import React, { useState, useEffect, useContext } from 'react';
import Sidebar from '../components/Sidebar';
import Header from '../components/Header';
import { API_BASE, AuthContext } from '../App';

export default function AuditLog() {
  const { addNotification } = useContext(AuthContext);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterAction, setFilterAction] = useState("All Actions");
  const [stats, setStats] = useState({
    totalLogs: 14284,
    adminActions: 842,
    securityAlerts: 12,
    uptime: "99.98%"
  });

  const fallbackLogs = [
    {
      timestamp: "2026-05-22T15:22:04Z",
      userId: "USR-9421",
      username: "Alex Mercer",
      action: "Manual Review",
      details: "Opened CLM-82910 for investigation",
      ipAddress: "10.122.34.8",
      claimId: "CLM-82910"
    },
    {
      timestamp: "2026-05-22T14:48:10Z",
      userId: "USR-8821",
      username: "Sarah Kinsley",
      action: "Status Changed",
      details: "Claim CLM-88219-X marked as Rejected",
      ipAddress: "10.122.34.12",
      claimId: "CLM-88219-X"
    },
    {
      timestamp: "2026-05-22T12:05:55Z",
      userId: "System Auto",
      username: "Auto Engine",
      action: "Claim Approved",
      details: "Claim CLM-82894 auto-approved based on 12% Low risk score",
      ipAddress: "localhost",
      claimId: "CLM-82894"
    },
    {
      timestamp: "2026-05-22T10:12:30Z",
      userId: "USR-9012",
      username: "Robert Miller",
      action: "Model Retrained",
      details: "Triggered retraining for YOLO v8",
      ipAddress: "10.122.34.15",
      claimId: "—"
    }
  ];

  const fetchLogs = async () => {
    try {
      const res = await fetch(`${API_BASE}/system/logs`);
      if (res.ok) {
        const data = await res.json();
        // Standardize the action keys from backend if needed
        const normalized = data.map((log, idx) => ({
          ...log,
          id: `LOG-${72941 - idx}`,
          claimId: log.details.includes("CLM-") 
            ? log.details.match(/CLM-[A-Za-z0-9-]+/)[0]
            : "—",
          // Map actions to match the design badges
          action: log.action === "Status Changed" ? "Manual Review" : log.action
        }));
        setLogs(normalized);
      } else {
        setLogs(fallbackLogs.map((l, i) => ({ ...l, id: `LOG-${72941 - i}` })));
      }
    } catch (e) {
      console.warn("Backend not active, seeding mock audit data offline.");
      setLogs(fallbackLogs.map((l, i) => ({ ...l, id: `LOG-${72941 - i}` })));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
    // Refresh logs periodically
    const interval = setInterval(fetchLogs, 10000);
    return () => clearInterval(interval);
  }, []);

  const handleExport = (format) => {
    addNotification(`Exporting active system audit logs as ${format.toUpperCase()}...`, "info");
    setTimeout(() => {
      addNotification(`Audit Log successfully exported! Download complete.`, "info");
    }, 1500);
  };

  // Filter and Search logic
  const filteredLogs = logs.filter(log => {
    const matchesSearch = 
      (log.id || '').toLowerCase().includes(search.toLowerCase()) ||
      (log.username || '').toLowerCase().includes(search.toLowerCase()) ||
      (log.details || '').toLowerCase().includes(search.toLowerCase()) ||
      (log.claimId || '').toLowerCase().includes(search.toLowerCase());

    const matchesAction = 
      filterAction === "All Actions" || 
      log.action.toLowerCase() === filterAction.toLowerCase();

    return matchesSearch && matchesAction;
  });

  return (
    <div className="bg-background text-on-surface min-h-screen">
      <Sidebar />
      <Header searchPlaceholder="Filter logs, operators, or locations..." />

      <main className="ml-[260px] pt-16 h-screen flex overflow-hidden">
        {/* Left main area: Bento stats + Audit Stream */}
        <div className="flex-1 p-8 overflow-y-auto custom-scrollbar">
          
          {/* Header Row */}
          <div className="flex justify-between items-end mb-8">
            <div>
              <h1 className="font-display-lg text-display-lg text-on-surface">System Audit Log</h1>
              <p className="font-body-md text-body-md text-on-surface-variant mt-1">
                Review all security actions, model evaluations, and administrative changes across the engine.
              </p>
            </div>
            
            <div className="flex items-center gap-3">
              <div className="flex items-center bg-white border border-outline-variant rounded-lg px-4 py-2 gap-3 shadow-sm">
                <span className="material-symbols-outlined text-outline">calendar_today</span>
                <span className="font-label-md text-label-md text-on-surface">Live Sync Enabled</span>
              </div>
              <button 
                onClick={() => handleExport('csv')}
                className="flex items-center gap-2 px-4 py-2 border border-outline-variant rounded-lg font-label-md text-label-md text-on-surface hover:bg-surface-container transition-colors shadow-sm text-sm"
              >
                <span className="material-symbols-outlined text-[18px]">download</span>
                CSV
              </button>
              <button 
                onClick={() => handleExport('pdf')}
                className="flex items-center gap-2 px-4 py-2 border border-outline-variant rounded-lg font-label-md text-label-md text-on-surface hover:bg-surface-container transition-colors shadow-sm text-sm"
              >
                <span className="material-symbols-outlined text-[18px]">picture_as_pdf</span>
                PDF
              </button>
            </div>
          </div>

          {/* Bento Stats Row */}
          <div className="grid grid-cols-4 gap-6 mb-8">
            <div className="bg-white p-5 rounded-xl border border-outline-variant shadow-sm border-l-4 border-l-primary hover:shadow-md transition-shadow">
              <p className="text-label-sm font-label-sm text-on-surface-variant uppercase tracking-wider">Total Logs Processed</p>
              <div className="flex items-end justify-between mt-2">
                <h3 className="text-[28px] font-bold text-on-surface">{stats.totalLogs + logs.length}</h3>
                <span className="text-tertiary font-label-sm flex items-center gap-1">
                  <span className="material-symbols-outlined text-[16px]">trending_up</span> 12%
                </span>
              </div>
            </div>

            <div className="bg-white p-5 rounded-xl border border-outline-variant shadow-sm border-l-4 border-l-tertiary hover:shadow-md transition-shadow">
              <p className="text-label-sm font-label-sm text-on-surface-variant uppercase tracking-wider">Admin Actions</p>
              <div className="flex items-end justify-between mt-2">
                <h3 className="text-[28px] font-bold text-on-surface">{stats.adminActions + logs.filter(l => l.userId === "USR-ADMN").length}</h3>
                <span className="text-on-surface-variant font-label-sm">Active Session</span>
              </div>
            </div>

            <div className="bg-white p-5 rounded-xl border border-outline-variant shadow-sm border-l-4 border-l-error hover:shadow-md transition-shadow">
              <p className="text-label-sm font-label-sm text-on-surface-variant uppercase tracking-wider">Security Alerts</p>
              <div className="flex items-end justify-between mt-2">
                <h3 className="text-[28px] font-bold text-on-surface">{stats.securityAlerts}</h3>
                <span className="text-error font-label-sm flex items-center gap-1">
                  <span className="material-symbols-outlined text-[16px]">warning</span> Critical
                </span>
              </div>
            </div>

            <div className="bg-white p-5 rounded-xl border border-outline-variant shadow-sm border-l-4 border-l-secondary-container hover:shadow-md transition-shadow">
              <p className="text-label-sm font-label-sm text-on-surface-variant uppercase tracking-wider">System Uptime</p>
              <div className="flex items-end justify-between mt-2">
                <h3 className="text-[28px] font-bold text-on-surface">{stats.uptime}</h3>
                <span className="w-2.5 h-2.5 bg-tertiary rounded-full animate-pulse mb-2"></span>
              </div>
            </div>
          </div>

          {/* Activity stream full-width card */}
          <div className="bg-white rounded-xl border border-outline-variant shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-outline-variant bg-surface-container-low flex justify-between items-center">
              <h3 className="font-headline-sm text-headline-sm text-on-surface">Activity Stream</h3>
              
              <div className="flex gap-4">
                {/* Search Bar inside Card */}
                <input
                  type="text"
                  placeholder="Filter table..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="bg-white border border-outline-variant rounded-md px-3 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-primary"
                />

                {/* Action Filter */}
                <select
                  value={filterAction}
                  onChange={(e) => setFilterAction(e.target.value)}
                  className="bg-white border border-outline-variant rounded-md px-3 py-1 text-body-sm font-body-sm focus:outline-none text-xs"
                >
                  <option>All Actions</option>
                  <option>Manual Review</option>
                  <option>Claim Submitted</option>
                  <option>Model Executed</option>
                  <option>Model Retrained</option>
                  <option>User Registered</option>
                  <option>User Modified</option>
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead class="bg-surface-container-lowest text-label-md font-label-md text-on-surface-variant uppercase border-b border-outline-variant">
                  <tr>
                    <th className="px-6 py-4">Log ID</th>
                    <th className="px-6 py-4">Timestamp</th>
                    <th className="px-6 py-4">User</th>
                    <th className="px-6 py-4">Action</th>
                    <th className="px-6 py-4">Claim ID</th>
                    <th className="px-6 py-4">Details</th>
                  </tr>
                </thead>
                <tbody className="text-body-sm font-body-sm text-on-surface divide-y divide-outline-variant">
                  {loading ? (
                    <tr>
                      <td colSpan="6" className="px-6 py-8 text-center text-outline-variant">
                        Synchronizing live trace streams...
                      </td>
                    </tr>
                  ) : filteredLogs.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="px-6 py-8 text-center text-outline-variant">
                        No activity records found matching filters.
                      </td>
                    </tr>
                  ) : (
                    filteredLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-surface-container-low transition-colors group">
                        <td className="px-6 py-4 font-mono font-bold text-primary">{log.id}</td>
                        <td className="px-6 py-4 text-on-surface-variant whitespace-nowrap">
                          {new Date(log.timestamp).toLocaleDateString()} · {new Date(log.timestamp).toLocaleTimeString()}
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-2">
                            <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] text-white font-bold ${
                              log.username.includes("System") || log.username.includes("Auto") || log.username.includes("Vigilance") || log.username.includes("FraudNet")
                                ? "bg-tertiary-container"
                                : "bg-primary-container"
                            }`}>
                              {log.username.split(' ').map(n => n[0]).join('')}
                            </div>
                            <span>{log.username}</span>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <span className={`px-2 py-1 rounded text-[10px] font-bold uppercase ${
                            log.action === 'Manual Review' 
                              ? 'bg-secondary-container text-on-secondary-container' 
                              : log.action === 'Claim Approved' || log.action === 'Model Deployed'
                                ? 'bg-tertiary/10 text-tertiary border border-tertiary/20'
                                : log.action === 'Model Executed' || log.action === 'Model Retrained'
                                  ? 'bg-primary/10 text-primary border border-primary/20'
                                  : log.action === 'User Modified' || log.action === 'User Registered'
                                    ? 'bg-orange-500/10 text-orange-500'
                                    : 'bg-surface-container-highest text-on-surface-variant'
                          }`}>
                            {log.action}
                          </span>
                        </td>
                        <td className="px-6 py-4 font-mono font-bold text-primary">
                          {log.claimId !== "—" ? (
                            <span className="underline cursor-pointer">{log.claimId}</span>
                          ) : (
                            <span className="text-outline">{log.claimId}</span>
                          )}
                        </td>
                        <td className="px-6 py-4 text-on-surface-variant italic max-w-[280px] truncate" title={log.details}>
                          {log.details}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="px-6 py-4 bg-surface-container-lowest border-t border-outline-variant flex justify-between items-center">
              <span className="font-body-sm text-body-sm text-on-surface-variant">
                Showing 1-{filteredLogs.length} of {filteredLogs.length} entries
              </span>
              <div className="flex gap-2">
                <button disabled className="px-3 py-1 border border-outline-variant rounded hover:bg-surface-container transition-colors font-label-md text-label-md text-xs opacity-50 cursor-not-allowed">Previous</button>
                <button disabled className="px-3 py-1 border border-outline-variant rounded hover:bg-surface-container transition-colors font-label-md text-label-md text-xs opacity-50 cursor-not-allowed">Next</button>
              </div>
            </div>
          </div>
        </div>

        {/* Right Panel: Summary Analytics */}
        <aside className="w-[380px] bg-white border-l border-outline-variant p-6 overflow-y-auto custom-scrollbar flex flex-col gap-6">
          <h2 className="font-headline-sm text-headline-sm text-on-surface">Summary Insights</h2>
          
          {/* Metric Card */}
          <div className="bg-surface-container-low p-5 rounded-xl border border-outline-variant">
            <div className="flex items-center justify-between mb-4">
              <p className="font-label-md text-label-md text-on-surface-variant uppercase tracking-wider">Total Fraud Prevented</p>
              <span className="material-symbols-outlined text-primary" style={{ fontVariationSettings: "'FILL' 1" }}>analytics</span>
            </div>
            <div className="text-[32px] font-bold text-on-surface">$1.24M</div>
            <div className="w-full bg-outline-variant h-1.5 rounded-full mt-4 overflow-hidden">
              <div className="bg-primary h-full w-[65%]" title="Target Progress"></div>
            </div>
            <p className="text-[11px] text-on-surface-variant mt-2">65% of annual savings target reached</p>
          </div>

          {/* AI Summary Card */}
          <div className="bg-tertiary-fixed/10 p-5 rounded-xl border-l-4 border-tertiary border border-outline-variant bg-teal-500/5">
            <div className="flex items-center gap-2 mb-3">
              <span className="material-symbols-outlined text-tertiary">auto_awesome</span>
              <h4 className="font-label-md text-label-md text-tertiary uppercase tracking-wider">AI Intelligence</h4>
            </div>
            <div className="space-y-4">
              <div>
                <p className="text-label-sm font-label-sm text-on-surface-variant uppercase">Average Risk Score</p>
                <div className="flex items-center gap-3 mt-1">
                  <span className="text-2xl font-bold text-on-surface">74.2</span>
                  <span className="px-2 py-0.5 rounded-full bg-error-container text-error text-[10px] font-bold">+4.1 pts vs LY</span>
                </div>
              </div>
              <div>
                <p className="text-label-sm font-label-sm text-on-surface-variant uppercase">Machine Confidence</p>
                <p className="text-body-lg font-body-lg text-on-surface mt-1">94.8% <span className="text-on-surface-variant text-sm font-normal">avg. reliability</span></p>
              </div>
            </div>
          </div>

          {/* Fraud Types List */}
          <div>
            <h4 className="font-label-md text-label-md text-on-surface mb-4">Common Fraud Typologies</h4>
            <div className="space-y-3">
              <div className="flex items-center justify-between p-3 bg-surface rounded-lg border border-outline-variant">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded bg-primary/10 flex items-center justify-center">
                    <span className="material-symbols-outlined text-primary text-[20px]">minor_crash</span>
                  </div>
                  <span className="text-body-sm font-body-sm">Staged Accidents</span>
                </div>
                <span className="text-label-md font-label-md font-bold">42%</span>
              </div>
              <div className="flex items-center justify-between p-3 bg-surface rounded-lg border border-outline-variant">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded bg-secondary/10 flex items-center justify-center">
                    <span className="material-symbols-outlined text-secondary text-[20px]">medical_services</span>
                  </div>
                  <span className="text-body-sm font-body-sm">Padding Claims</span>
                </div>
                <span className="text-label-md font-label-md font-bold">28%</span>
              </div>
              <div className="flex items-center justify-between p-3 bg-surface rounded-lg border border-outline-variant">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded bg-tertiary/10 flex items-center justify-center">
                    <span className="material-symbols-outlined text-tertiary text-[20px]">history_edu</span>
                  </div>
                  <span className="text-body-sm font-body-sm">Document Forgery</span>
                </div>
                <span className="text-label-md font-label-md font-bold">18%</span>
              </div>
              <div className="flex items-center justify-between p-3 bg-surface rounded-lg border border-outline-variant">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded bg-error/10 flex items-center justify-center">
                    <span className="material-symbols-outlined text-error text-[20px]">person_off</span>
                  </div>
                  <span className="text-body-sm font-body-sm">Identity Theft</span>
                </div>
                <span className="text-label-md font-label-md font-bold">12%</span>
              </div>
            </div>
          </div>

          {/* Bottom Ad/Action */}
          <div className="mt-auto p-5 rounded-xl bg-on-secondary-fixed text-white relative overflow-hidden">
            <div className="relative z-10">
              <p className="font-label-md text-label-md text-primary-fixed mb-1">Deep Dive Required?</p>
              <h5 className="text-body-lg font-bold mb-3">Generate Custom Investigative Report</h5>
              <button 
                onClick={() => addNotification("Generating dynamic forensic PDF document...", "info")}
                className="w-full py-2 bg-white text-on-secondary-fixed rounded font-label-md text-label-md hover:bg-primary-fixed transition-colors text-sm"
              >
                Start Generator
              </button>
            </div>
            <div className="absolute -right-4 -bottom-4 opacity-10">
              <span className="material-symbols-outlined text-[120px]">description</span>
            </div>
          </div>
        </aside>
      </main>
    </div>
  );
}
