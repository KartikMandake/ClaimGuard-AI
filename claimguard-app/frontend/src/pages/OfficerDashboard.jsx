import React, { useContext, useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import Header from '../components/Header';
import { ClaimsContext, AuthContext, API_BASE } from '../App';

export default function OfficerDashboard() {
  const { claims, refreshClaims } = useContext(ClaimsContext);
  const { user } = useContext(AuthContext);
  const navigate = useNavigate();

  // Filters
  const [riskFilter, setRiskFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [assigneeFilter, setAssigneeFilter] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");

  const [stats, setStats] = useState({
    totalClaims: 0,
    pending: 0,
    highRisk: 0,
    approved: 0
  });

  // Fetch stats from backend
  const fetchStats = async () => {
    try {
      const res = await fetch(`${API_BASE}/system/stats`);
      if (res.ok) {
        const data = await res.json();
        setStats(data);
      }
    } catch (e) {
      // Offline fallback counts
      const pending = claims.filter(c => c.status === 'Pending').length;
      const approved = claims.filter(c => c.status === 'Approved').length;
      const highRisk = claims.filter(c => c.riskLevel === 'High').length;
      setStats({
        totalClaims: claims.length,
        pending,
        highRisk,
        approved
      });
    }
  };

  useEffect(() => {
    refreshClaims();
    fetchStats();
  }, [claims.length]);

  // Apply filters
  const filteredClaims = claims.filter(claim => {
    const matchesRisk = riskFilter === "All" || claim.riskLevel === riskFilter;
    const matchesStatus = statusFilter === "All" || claim.status === statusFilter;
    const matchesAssignee = assigneeFilter === "All" || 
      (assigneeFilter === "Me" && claim.assignedTo === "Alex Mercer") ||
      (assigneeFilter === "Unassigned" && claim.assignedTo === "System Auto");
      
    const matchesSearch = searchQuery === "" || 
      claim.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
      claim.customerName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      claim.vehicleReg.toLowerCase().includes(searchQuery.toLowerCase()) ||
      claim.title.toLowerCase().includes(searchQuery.toLowerCase());

    return matchesRisk && matchesStatus && matchesAssignee && matchesSearch;
  });

  return (
    <div className="bg-background font-body-md text-on-background min-h-screen">
      <Sidebar />
      <Header searchPlaceholder="Search claims, policy IDs or customers..." />

      <main className="ml-[260px] pt-24 px-8 pb-12 min-h-screen">
        {/* Top Title Area */}
        <div className="flex justify-between items-end mb-8">
          <div>
            <h2 className="text-display-lg font-display-lg text-on-surface">Claims Dashboard</h2>
            <p className="text-body-md text-on-surface-variant mt-1">Real-time surveillance of pending and high-risk claims.</p>
          </div>
          <div className="flex gap-2">
            <button className="flex items-center gap-2 px-4 py-2 bg-white border border-outline-variant rounded-lg text-label-md hover:bg-surface-container-low transition-colors">
              <span className="material-symbols-outlined text-[18px]">calendar_today</span>
              Last 30 Days
            </button>
            <button
              onClick={() => window.print()}
              className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-label-md hover:bg-primary-container transition-colors shadow-sm"
            >
              <span className="material-symbols-outlined text-[18px]">download</span>
              Export Analysis
            </button>
          </div>
        </div>

        {/* Stats Bento Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-gutter mb-8">
          <div className="bg-white p-md rounded-xl border border-outline-variant shadow-sm flex flex-col justify-between hover:shadow-md transition-all duration-250 cursor-pointer">
            <div className="flex justify-between items-start">
              <div className="p-2 bg-primary-container/10 rounded-lg">
                <span className="material-symbols-outlined text-primary">analytics</span>
              </div>
              <span className="text-label-sm text-tertiary flex items-center gap-1 font-bold">
                <span className="material-symbols-outlined text-xs">trending_up</span> +12%
              </span>
            </div>
            <div className="mt-4">
              <p className="text-label-md text-on-surface-variant uppercase tracking-wide">Total Claims</p>
              <p className="text-display-lg font-display-lg text-on-surface">{stats.totalClaims || claims.length}</p>
            </div>
          </div>

          <div className="bg-white p-md rounded-xl border border-outline-variant shadow-sm flex flex-col justify-between hover:shadow-md transition-all duration-250 cursor-pointer">
            <div className="flex justify-between items-start">
              <div className="p-2 bg-secondary-container/10 rounded-lg">
                <span className="material-symbols-outlined text-secondary">pending_actions</span>
              </div>
              <span className="text-label-sm text-outline flex items-center gap-1 font-bold">
                stable
              </span>
            </div>
            <div className="mt-4">
              <p className="text-label-md text-on-surface-variant uppercase tracking-wide">Pending</p>
              <p className="text-display-lg font-display-lg text-on-surface">{stats.pending || claims.filter(c => c.status === 'Pending').length}</p>
            </div>
          </div>

          <div className="bg-white p-md rounded-xl border border-error/20 shadow-sm flex flex-col justify-between hover:shadow-md transition-all duration-250 cursor-pointer">
            <div className="flex justify-between items-start">
              <div className="p-2 bg-error-container/10 rounded-lg">
                <span className="material-symbols-outlined text-error">warning</span>
              </div>
              <span className="text-label-sm text-error flex items-center gap-1 font-bold">
                <span className="material-symbols-outlined text-xs">trending_up</span> +5%
              </span>
            </div>
            <div className="mt-4">
              <p className="text-label-md text-on-surface-variant uppercase tracking-wide">High Risk</p>
              <p className="text-display-lg font-display-lg text-error">{stats.highRisk || claims.filter(c => c.riskLevel === 'High').length}</p>
            </div>
          </div>

          <div className="bg-white p-md rounded-xl border border-outline-variant shadow-sm flex flex-col justify-between hover:shadow-md transition-all duration-250 cursor-pointer">
            <div className="flex justify-between items-start">
              <div className="p-2 bg-tertiary-container/10 rounded-lg">
                <span className="material-symbols-outlined text-tertiary">verified_user</span>
              </div>
              <span className="text-label-sm text-tertiary flex items-center gap-1 font-bold">
                <span className="material-symbols-outlined text-xs">trending_up</span> +18%
              </span>
            </div>
            <div className="mt-4">
              <p className="text-label-md text-on-surface-variant uppercase tracking-wide">Approved</p>
              <p className="text-display-lg font-display-lg text-on-surface">{stats.approved || claims.filter(c => c.status === 'Approved').length}</p>
            </div>
          </div>
        </div>

        {/* Filter Bar & AI Banner */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter mb-6">
          <div className="lg:col-span-8 bg-white p-4 rounded-xl border border-outline-variant shadow-sm flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2 border-r border-outline-variant pr-4 mr-2">
              <span className="material-symbols-outlined text-outline">filter_list</span>
              <span className="text-label-md text-on-surface-variant uppercase">Filters</span>
            </div>
            <select
              className="h-9 px-3 border border-outline-variant rounded-lg bg-surface-container-lowest text-body-sm focus:border-primary outline-none"
              value={riskFilter}
              onChange={(e) => setRiskFilter(e.target.value)}
            >
              <option value="All">All Risk Levels</option>
              <option value="High">High Risk</option>
              <option value="Medium">Medium Risk</option>
              <option value="Low">Low Risk</option>
            </select>
            <select
              className="h-9 px-3 border border-outline-variant rounded-lg bg-surface-container-lowest text-body-sm focus:border-primary outline-none"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="All">All Statuses</option>
              <option value="Pending">Pending</option>
              <option value="Under Review">Under Review</option>
              <option value="Approved">Approved</option>
              <option value="Rejected">Rejected</option>
            </select>
            <select
              className="h-9 px-3 border border-outline-variant rounded-lg bg-surface-container-lowest text-body-sm focus:border-primary outline-none"
              value={assigneeFilter}
              onChange={(e) => setAssigneeFilter(e.target.value)}
            >
              <option value="All">Assigned To</option>
              <option value="Me">Me (Alex Mercer)</option>
              <option value="Unassigned">Unassigned (Auto)</option>
            </select>
            <div className="flex-1 min-w-[120px]">
              <input
                className="w-full h-9 px-3 border border-outline-variant rounded-lg bg-surface-container-lowest text-body-sm focus:border-primary outline-none"
                placeholder="Reg/ID Search..."
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>

          <div className="lg:col-span-4 ai-accent-card p-4 rounded-xl shadow-sm flex items-start gap-3">
            <span className="material-symbols-outlined text-tertiary" style={{ fontVariationSettings: "'FILL' 1" }}>bolt</span>
            <div>
              <p className="text-label-md font-bold text-on-tertiary-fixed-variant">AI VIGILANCE UPDATE</p>
              <p className="text-body-sm text-on-surface-variant leading-tight">3 new high-risk anomalies detected. YOLO and FraudNet analysis loaded.</p>
            </div>
          </div>
        </div>

        {/* Claims Table */}
        <div className="bg-white rounded-xl border border-outline-variant shadow-sm overflow-hidden animate-fade-in">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-surface-container-low border-b border-outline-variant">
                  <th className="px-6 py-4 text-label-md text-on-surface-variant uppercase tracking-wider">Claim ID</th>
                  <th className="px-6 py-4 text-label-md text-on-surface-variant uppercase tracking-wider">Customer</th>
                  <th className="px-6 py-4 text-label-md text-on-surface-variant uppercase tracking-wider">Submitted</th>
                  <th className="px-6 py-4 text-label-md text-on-surface-variant uppercase tracking-wider">Vehicle Reg</th>
                  <th className="px-6 py-4 text-label-md text-on-surface-variant uppercase tracking-wider">Fraud Score</th>
                  <th className="px-6 py-4 text-label-md text-on-surface-variant uppercase tracking-wider">Risk Level</th>
                  <th className="px-6 py-4 text-label-md text-on-surface-variant uppercase tracking-wider">Status</th>
                  <th className="px-6 py-4 text-label-md text-on-surface-variant uppercase tracking-wider">Assigned</th>
                  <th className="px-6 py-4 text-label-md text-on-surface-variant uppercase tracking-wider text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {filteredClaims.length === 0 ? (
                  <tr>
                    <td colSpan="9" className="px-6 py-12 text-center text-on-surface-variant text-body-md">
                      No claims found matching current filter configuration.
                    </td>
                  </tr>
                ) : (
                  filteredClaims.map((claim) => (
                    <tr key={claim.id} className="hover:bg-surface-container-lowest transition-colors group">
                      <td className="px-6 py-4 text-body-md font-bold text-primary">{claim.id}</td>
                      <td className="px-6 py-4 text-body-md font-medium text-on-surface">{claim.customerName}</td>
                      <td className="px-6 py-4 text-body-sm text-on-surface-variant">{claim.date}</td>
                      <td className="px-6 py-4 text-body-sm font-mono text-on-surface-variant">{claim.vehicleReg}</td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <div className="w-24 h-2 bg-surface-container rounded-full overflow-hidden">
                            <div
                              className={`h-full ${
                                claim.fraudScore > 75 ? 'bg-error' :
                                claim.fraudScore > 35 ? 'bg-orange-500' :
                                'bg-tertiary'
                              }`}
                              style={{ width: `${claim.fraudScore}%` }}
                            ></div>
                          </div>
                          <span className="text-label-sm text-on-surface-variant">{claim.fraudScore}%</span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className={`px-2 py-1 text-white text-[10px] font-bold rounded uppercase flex items-center gap-1 w-fit ${
                          claim.riskLevel === 'High' ? 'bg-error' :
                          claim.riskLevel === 'Medium' ? 'bg-orange-500' :
                          'bg-tertiary'
                        }`}>
                          {claim.riskLevel}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <span className={`px-3 py-1 text-label-sm rounded-full border ${
                          claim.status === 'Approved' ? 'bg-tertiary/10 text-tertiary border-tertiary/20' :
                          claim.status === 'Rejected' ? 'bg-error/10 text-error border-error/20' :
                          claim.status === 'Under Review' ? 'bg-secondary-container/20 text-on-secondary-container border-secondary-container' :
                          'bg-primary-container/10 text-on-primary-fixed-variant border-primary-container/20'
                        }`}>
                          {claim.status}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        {claim.assignedTo === 'Alex Mercer' ? (
                          <div className="flex items-center gap-2">
                            <div className="w-6 h-6 rounded-full bg-primary-container text-white flex items-center justify-center text-[10px] font-bold">AM</div>
                            <span className="text-body-sm text-on-surface-variant">Me</span>
                          </div>
                        ) : (
                          <span className="text-body-sm text-outline italic">{claim.assignedTo}</span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <button
                          onClick={() => navigate(`/officer/verify/${claim.id}`)}
                          className="px-4 py-1.5 bg-primary text-white text-label-md rounded hover:bg-primary-container transition-all active:scale-95"
                        >
                          Review
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          <div className="bg-surface-container-low px-6 py-4 flex items-center justify-between border-t border-outline-variant">
            <p className="text-body-sm text-on-surface-variant">Showing {filteredClaims.length} of {claims.length} claims</p>
            <div className="flex items-center gap-1">
              <button className="p-1.5 rounded hover:bg-surface-container-high transition-colors" disabled>
                <span className="material-symbols-outlined">chevron_left</span>
              </button>
              <button className="w-8 h-8 flex items-center justify-center rounded bg-primary text-white text-label-md">1</button>
              <button className="p-1.5 rounded hover:bg-surface-container-high transition-colors" disabled>
                <span className="material-symbols-outlined">chevron_right</span>
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
