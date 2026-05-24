import React, { useState, useEffect, useContext } from 'react';
import Sidebar from '../components/Sidebar';
import Header from '../components/Header';
import { API_BASE, AuthContext } from '../App';

export default function AdminDashboard() {
  const { addNotification } = useContext(AuthContext);
  const [users, setUsers] = useState([]);
  const [models, setModels] = useState([]);
  const [stats, setStats] = useState({
    totalClaims: 842,
    pending: 120,
    active: 320,
    highRisk: 12,
    approved: 210,
    modelsCount: 3,
    uptime: "99.98%",
    usersCount: 1248
  });
  const [loading, setLoading] = useState(true);

  const fallbackUsers = [
    { id: "USR-8821", name: "Sarah Kinsley", role: "Senior Investigator", email: "sarah.k@claimguard.ai", status: "Active" },
    { id: "USR-9012", name: "Robert Miller", role: "Risk Analyst", email: "robert.m@claimguard.ai", status: "Active" },
    { id: "USR-7433", name: "Jane Pearson", role: "Claims Processor", email: "jane.p@claimguard.ai", status: "Inactive" },
    { id: "USR-9421", name: "Alex Mercer", role: "Senior Investigator", email: "alex.m@claimguard.ai", status: "Active" }
  ];

  const fallbackModels = [
    { id: "efficientnet", name: "EfficientNet v2.1", type: "Vision & Feature Extraction", status: "ACTIVE", lastTrained: "2026-04-12", progress: 100 },
    { id: "yolov8", name: "YOLO v8", type: "Object & Damage Detection", status: "IDLE", lastTrained: "2026-05-04", progress: 100 },
    { id: "fraudnet", name: "LSTM FraudNet", type: "Temporal Pattern Analysis", status: "ACTIVE", lastTrained: "2026-05-22", progress: 100 }
  ];

  const fetchData = async () => {
    try {
      // 1. Fetch system stats
      const statsRes = await fetch(`${API_BASE}/system/stats`);
      if (statsRes.ok) {
        const statsData = await statsRes.json();
        setStats(statsData);
      }

      // 2. Fetch users
      const usersRes = await fetch(`${API_BASE}/users`);
      if (usersRes.ok) {
        const usersData = await usersRes.json();
        setUsers(usersData);
      } else {
        setUsers(fallbackUsers);
      }

      // 3. Fallback/Fetch models
      // In server.js we read models from db.json but do not have a dedicated GET /api/models.
      // Let's call /api/system/stats and populate or fallback
      // Since models are inside db.json, we can also query a mock or read models
      setModels(fallbackModels);
      setLoading(false);
    } catch (e) {
      console.warn("Backend not running. Scaffolding admin panels offline.");
      setUsers(fallbackUsers);
      setModels(fallbackModels);
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    // Poll updates every 5 seconds to show active model retraining updates and users toggling.
    const interval = setInterval(fetchData, 5000);
    return () => clearInterval(interval);
  }, []);

  // Toggle user status handler
  const handleToggleUser = async (userId, currentStatus) => {
    const nextStatus = currentStatus === 'Active' ? 'Inactive' : 'Active';
    
    // Optimistic UI update
    setUsers(prev => prev.map(u => u.id === userId ? { ...u, status: nextStatus } : u));
    
    try {
      const res = await fetch(`${API_BASE}/users/${userId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus })
      });
      if (res.ok) {
        addNotification(`User ${userId} Access privilege changed to ${nextStatus}.`, "info");
      } else {
        addNotification(`Error toggling access state on server.`, "alert");
        // Revert UI
        setUsers(prev => prev.map(u => u.id === userId ? { ...u, status: currentStatus } : u));
      }
    } catch (e) {
      addNotification(`Offline mode. Simulating user access toggle to ${nextStatus}.`, "info");
    }
  };

  // Dispatch Model Retrain handler
  const handleRetrainModel = async (modelId, modelName) => {
    try {
      const res = await fetch(`${API_BASE}/models/${modelId}/retrain`, {
        method: 'POST'
      });
      if (res.ok) {
        addNotification(`Initiated retraining cycles for ${modelName}. Validation epochs started.`, "alert");
        setModels(prev => prev.map(m => m.id === modelId ? { ...m, status: "UPDATING", progress: 0 } : m));
        
        // Poll for progress updates
        let fakeProgress = 0;
        const progressInterval = setInterval(() => {
          fakeProgress += 20;
          if (fakeProgress >= 100) {
            clearInterval(progressInterval);
            setModels(prev => prev.map(m => m.id === modelId ? { ...m, status: "ACTIVE", lastTrained: new Date().toISOString().split('T')[0], progress: 100 } : m));
          } else {
            setModels(prev => prev.map(m => m.id === modelId ? { ...m, progress: fakeProgress } : m));
          }
        }, 3000);
      } else {
        addNotification(`Failed to dispatch retraining request for ${modelName}.`, "alert");
      }
    } catch (e) {
      addNotification(`Connection error. Starting offline retraining simulation for ${modelName}.`, "info");
      setModels(prev => prev.map(m => m.id === modelId ? { ...m, status: "UPDATING", progress: 0 } : m));
      
      let fakeProgress = 0;
      const progressInterval = setInterval(() => {
        fakeProgress += 25;
        if (fakeProgress >= 100) {
          clearInterval(progressInterval);
          setModels(prev => prev.map(m => m.id === modelId ? { ...m, status: "ACTIVE", lastTrained: new Date().toISOString().split('T')[0], progress: 100 } : m));
          addNotification(`${modelName} retraining simulation completed successfully.`, "info");
        } else {
          setModels(prev => prev.map(m => m.id === modelId ? { ...m, progress: fakeProgress } : m));
        }
      }, 2000);
    }
  };

  return (
    <div className="bg-background text-on-surface min-h-screen">
      <Sidebar />
      <Header searchPlaceholder="Global admin node controls..." />

      <main className="ml-[260px] pt-24 pb-12 px-8 min-h-screen">
        <div className="max-w-6xl mx-auto w-full space-y-8">
          
          {/* Section title */}
          <div>
            <h1 className="font-display-lg text-display-lg text-on-surface">Admin System Dashboard</h1>
            <p className="font-body-md text-body-md text-on-surface-variant mt-1">
              Supervise active database users, orchestrate forensic AI models, and audit core pipeline uptime metrics.
            </p>
          </div>

          {/* Top Stats Bento Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="bg-white p-5 rounded-xl border border-outline-variant shadow-sm flex flex-col hover:shadow-md transition-shadow">
              <div className="flex justify-between items-start mb-4">
                <span className="material-symbols-outlined p-2 bg-primary-fixed-dim text-on-primary-fixed rounded-lg">group</span>
                <span className="text-tertiary text-label-sm font-bold">+12% vs LW</span>
              </div>
              <h3 className="text-on-surface-variant font-label-md text-label-md uppercase mb-1">Total Users</h3>
              <p className="text-display-lg font-display-lg">{stats.usersCount || users.length}</p>
            </div>

            <div className="bg-white p-5 rounded-xl border border-outline-variant shadow-sm flex flex-col hover:shadow-md transition-shadow">
              <div className="flex justify-between items-start mb-4">
                <span className="material-symbols-outlined p-2 bg-secondary-container text-on-secondary-container rounded-lg">fact_check</span>
                <span className="text-error text-label-sm font-bold">+4% critical</span>
              </div>
              <h3 className="text-on-surface-variant font-label-md text-label-md uppercase mb-1">Active Claims</h3>
              <p className="text-display-lg font-display-lg">{stats.totalClaims || 842}</p>
            </div>

            <div className="bg-white p-5 rounded-xl border border-outline-variant shadow-sm flex flex-col hover:shadow-md transition-shadow">
              <div className="flex justify-between items-start mb-4">
                <span className="material-symbols-outlined p-2 bg-tertiary-fixed text-on-tertiary-fixed rounded-lg">psychology</span>
                <span className="text-on-surface-variant text-label-sm font-bold">8 Live Engines</span>
              </div>
              <h3 className="text-on-surface-variant font-label-md text-label-md uppercase mb-1">Models Running</h3>
              <p className="text-display-lg font-display-lg">{stats.modelsCount || 3}</p>
            </div>

            <div className="bg-white p-5 rounded-xl border border-outline-variant shadow-sm flex flex-col hover:shadow-md transition-shadow">
              <div className="flex justify-between items-start mb-4">
                <span className="material-symbols-outlined p-2 bg-primary-container text-white rounded-lg">bolt</span>
                <span className="text-tertiary text-label-sm font-bold">Optimal</span>
              </div>
              <h3 className="text-on-surface-variant font-label-md text-label-md uppercase mb-1">System Uptime</h3>
              <p className="text-display-lg font-display-lg">{stats.uptime || "99.98%"}</p>
            </div>
          </div>

          {/* Charts Section */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            
            {/* Bar Chart: Claims by Risk */}
            <div className="lg:col-span-2 bg-white p-6 rounded-xl border border-outline-variant shadow-sm flex flex-col justify-between">
              <div className="flex justify-between items-center mb-6">
                <div>
                  <h2 className="text-headline-sm font-headline-sm font-bold text-on-surface">Claims by Risk Profile</h2>
                  <p className="text-body-sm text-on-surface-variant">Daily distribution of risk severity across active intake.</p>
                </div>
                <select className="bg-surface-container border-none rounded-lg text-label-md py-1 px-3 focus:outline-none">
                  <option>Last 7 Days</option>
                  <option>Last 30 Days</option>
                </select>
              </div>

              {/* Dynamic pure HTML/Tailwind chart */}
              <div className="h-64 flex items-end justify-between gap-4 px-4">
                {/* Mon */}
                <div className="flex flex-col items-center flex-1 gap-1">
                  <div className="w-full flex flex-col-reverse h-48 bg-surface-container rounded-t-lg overflow-hidden">
                    <div className="h-[20%] bg-error w-full hover:brightness-110 transition-all" title="High: 20%"></div>
                    <div className="h-[30%] bg-secondary-container w-full hover:brightness-110 transition-all" title="Medium: 30%"></div>
                    <div className="h-[40%] bg-tertiary w-full hover:brightness-110 transition-all" title="Low: 40%"></div>
                  </div>
                  <span className="text-label-sm text-on-surface-variant mt-1">Mon</span>
                </div>
                {/* Tue */}
                <div className="flex flex-col items-center flex-1 gap-1">
                  <div className="w-full flex flex-col-reverse h-48 bg-surface-container rounded-t-lg overflow-hidden">
                    <div className="h-[15%] bg-error w-full" title="High"></div>
                    <div className="h-[25%] bg-secondary-container w-full" title="Medium"></div>
                    <div className="h-[55%] bg-tertiary w-full" title="Low"></div>
                  </div>
                  <span className="text-label-sm text-on-surface-variant mt-1">Tue</span>
                </div>
                {/* Wed */}
                <div className="flex flex-col items-center flex-1 gap-1">
                  <div className="w-full flex flex-col-reverse h-48 bg-surface-container rounded-t-lg overflow-hidden">
                    <div className="h-[35%] bg-error w-full" title="High"></div>
                    <div className="h-[20%] bg-secondary-container w-full" title="Medium"></div>
                    <div className="h-[30%] bg-tertiary w-full" title="Low"></div>
                  </div>
                  <span className="text-label-sm text-on-surface-variant mt-1">Wed</span>
                </div>
                {/* Thu */}
                <div className="flex flex-col items-center flex-1 gap-1">
                  <div className="w-full flex flex-col-reverse h-48 bg-surface-container rounded-t-lg overflow-hidden">
                    <div className="h-[10%] bg-error w-full" title="High"></div>
                    <div className="h-[40%] bg-secondary-container w-full" title="Medium"></div>
                    <div className="h-[45%] bg-tertiary w-full" title="Low"></div>
                  </div>
                  <span className="text-label-sm text-on-surface-variant mt-1">Thu</span>
                </div>
                {/* Fri */}
                <div className="flex flex-col items-center flex-1 gap-1">
                  <div className="w-full flex flex-col-reverse h-48 bg-surface-container rounded-t-lg overflow-hidden">
                    <div className="h-[25%] bg-error w-full" title="High"></div>
                    <div className="h-[25%] bg-secondary-container w-full" title="Medium"></div>
                    <div className="h-[40%] bg-tertiary w-full" title="Low"></div>
                  </div>
                  <span className="text-label-sm text-on-surface-variant mt-1">Fri</span>
                </div>
                {/* Sat */}
                <div className="flex flex-col items-center flex-1 gap-1">
                  <div className="w-full flex flex-col-reverse h-48 bg-surface-container rounded-t-lg overflow-hidden">
                    <div className="h-[5%] bg-error w-full" title="High"></div>
                    <div className="h-[15%] bg-secondary-container w-full" title="Medium"></div>
                    <div className="h-[70%] bg-tertiary w-full" title="Low"></div>
                  </div>
                  <span className="text-label-sm text-on-surface-variant mt-1">Sat</span>
                </div>
                {/* Sun */}
                <div className="flex flex-col items-center flex-1 gap-1">
                  <div className="w-full flex flex-col-reverse h-48 bg-surface-container rounded-t-lg overflow-hidden">
                    <div className="h-[8%] bg-error w-full" title="High"></div>
                    <div className="h-[12%] bg-secondary-container w-full" title="Medium"></div>
                    <div className="h-[65%] bg-tertiary w-full" title="Low"></div>
                  </div>
                  <span className="text-label-sm text-on-surface-variant mt-1">Sun</span>
                </div>
              </div>

              <div className="flex justify-center gap-6 mt-6 border-t border-outline-variant pt-4">
                <div className="flex items-center gap-2"><div class="w-3 h-3 bg-error rounded-sm"></div><span class="text-label-sm font-medium">High Risk</span></div>
                <div className="flex items-center gap-2"><div class="w-3 h-3 bg-secondary-container rounded-sm"></div><span class="text-label-sm font-medium">Medium Risk</span></div>
                <div className="flex items-center gap-2"><div class="w-3 h-3 bg-tertiary rounded-sm"></div><span class="text-label-sm font-medium">Low Risk</span></div>
              </div>
            </div>

            {/* Donut Chart: Status Breakdown */}
            <div className="bg-white p-6 rounded-xl border border-outline-variant shadow-sm flex flex-col justify-between">
              <div>
                <h2 className="text-headline-sm font-headline-sm font-bold text-on-surface">Status Breakdown</h2>
                <p className="text-body-sm text-on-surface-variant mt-0.5">Workflow distribution metrics.</p>
              </div>

              <div className="flex-1 flex flex-col items-center justify-center my-6">
                <div className="relative w-40 h-40">
                  <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
                    <circle cx="18" cy="18" fill="transparent" r="16" stroke="#eceef4" strokeWidth="4"></circle>
                    <circle cx="18" cy="18" fill="transparent" r="16" stroke="#005c9b" strokeDasharray="60 40" strokeDashoffset="0" strokeWidth="4"></circle>
                    <circle cx="18" cy="18" fill="transparent" r="16" stroke="#008075" strokeDasharray="25 75" strokeDashoffset="-60" strokeWidth="4"></circle>
                    <circle cx="18" cy="18" fill="transparent" r="16" stroke="#ba1a1a" strokeDasharray="15 85" strokeDashoffset="-85" strokeWidth="4"></circle>
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-2xl font-bold">842</span>
                    <span className="text-[9px] uppercase tracking-wider text-on-surface-variant font-semibold">Total active</span>
                  </div>
                </div>
              </div>

              <div className="space-y-2 mt-4 pt-4 border-t border-outline-variant">
                <div className="flex justify-between items-center text-body-sm">
                  <span className="flex items-center gap-2 font-medium"><div className="w-2 h-2 rounded-full bg-primary"></div>Processing</span>
                  <span className="font-bold">60%</span>
                </div>
                <div className="flex justify-between items-center text-body-sm">
                  <span className="flex items-center gap-2 font-medium"><div className="w-2 h-2 rounded-full bg-tertiary-container bg-teal-600"></div>Approved</span>
                  <span className="font-bold">25%</span>
                </div>
                <div className="flex justify-between items-center text-body-sm">
                  <span className="flex items-center gap-2 font-medium"><div className="w-2 h-2 rounded-full bg-error"></div>Rejected</span>
                  <span className="font-bold">15%</span>
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-4 gap-6">
            
            {/* User Management Table */}
            <div className="xl:col-span-3 bg-white rounded-xl border border-outline-variant shadow-sm overflow-hidden flex flex-col justify-between">
              <div>
                <div className="px-6 py-4 border-b border-outline-variant bg-surface-container-low flex justify-between items-center">
                  <h2 className="text-headline-sm font-headline-sm font-bold text-on-surface">User Access Control</h2>
                  <span className="text-body-sm text-on-surface-variant">Click toggles to revoke or grant system access instantly.</span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead className="bg-surface-container-low text-on-surface-variant font-label-md text-label-md uppercase border-b border-outline-variant">
                      <tr>
                        <th className="px-6 py-3">User ID</th>
                        <th className="px-6 py-3">Name</th>
                        <th className="px-6 py-3">Role</th>
                        <th className="px-6 py-3">Status</th>
                        <th className="px-6 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-outline-variant">
                      {users.length === 0 ? (
                        <tr>
                          <td colSpan="5" className="px-6 py-8 text-center text-outline-variant">
                            Loading active user profiles...
                          </td>
                        </tr>
                      ) : (
                        users.map((user) => (
                          <tr key={user.id} className="hover:bg-surface-container-low transition-colors group">
                            <td className="px-6 py-4 font-body-md text-primary font-bold">#{user.id}</td>
                            <td className="px-6 py-4">
                              <div className="flex items-center gap-3">
                                <div className="w-8 h-8 rounded-full bg-primary-fixed flex items-center justify-center text-on-primary-fixed font-bold text-xs">
                                  {user.name.split(' ').map(n => n[0]).join('')}
                                </div>
                                <div className="flex flex-col">
                                  <span className="font-body-md text-on-surface font-semibold">{user.name}</span>
                                  <span className="text-xs text-on-surface-variant">{user.email}</span>
                                </div>
                              </div>
                            </td>
                            <td className="px-6 py-4">
                              <span className="px-2 py-1 bg-surface-container-high rounded-md text-[11px] font-bold text-on-surface-variant">
                                {user.role}
                              </span>
                            </td>
                            <td className="px-6 py-4">
                              <label className="relative inline-flex items-center cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={user.status === 'Active'}
                                  onChange={() => handleToggleUser(user.id, user.status)}
                                  className="sr-only peer"
                                />
                                <div className="w-9 h-5 bg-outline-variant peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-primary"></div>
                              </label>
                            </td>
                            <td className="px-6 py-4 text-right">
                              <button 
                                onClick={() => addNotification(`Modifying profile actions for user ${user.id} requires root console.`, "info")}
                                className="p-1 hover:text-primary transition-colors inline-block mr-2"
                              >
                                <span className="material-symbols-outlined text-lg">edit</span>
                              </button>
                              <button 
                                onClick={() => addNotification(`Hard deleting profiles is restricted under GDPR directives. Please toggle access state.`, "alert")}
                                className="p-1 hover:text-error transition-colors inline-block"
                              >
                                <span className="material-symbols-outlined text-lg">delete</span>
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="px-6 py-4 bg-surface-container-lowest border-t border-outline-variant flex justify-between items-center">
                <span className="font-body-sm text-body-sm text-on-surface-variant">
                  Showing 1-{users.length} of {users.length} registered profiles
                </span>
                <button
                  onClick={() => addNotification("New investigator accounts must register via security auth portals.", "info")}
                  className="px-4 py-2 bg-primary text-white rounded font-label-md hover:bg-primary-container transition-colors shadow-sm text-sm"
                >
                  Register Profile
                </button>
              </div>
            </div>

            {/* Model Management Sidebar UI */}
            <div className="bg-white rounded-xl border border-outline-variant shadow-sm overflow-hidden h-fit flex flex-col">
              <div className="px-6 py-4 border-b border-outline-variant bg-on-secondary-fixed text-white bg-slate-900">
                <h2 className="text-headline-sm font-headline-sm font-bold">Neural Engine</h2>
                <p className="text-xs opacity-70">Active Analytics Engines</p>
              </div>

              <div className="p-4 space-y-4">
                {models.map((model) => (
                  <div key={model.id} className={`p-4 bg-surface-container-low rounded-lg border-l-4 ${
                    model.id === 'efficientnet' ? 'border-tertiary' : (model.id === 'yolov8' ? 'border-primary' : 'border-error')
                  }`}>
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <h4 className="font-bold text-body-md text-on-surface text-sm">{model.name}</h4>
                        <p className="text-[10px] text-on-surface-variant font-medium leading-none">{model.type}</p>
                      </div>
                      <span className={`text-[9px] font-bold tracking-wider px-2 py-0.5 rounded leading-none ${
                        model.status === 'ACTIVE' 
                          ? 'text-tertiary bg-tertiary/10' 
                          : model.status === 'UPDATING' 
                            ? 'text-orange-500 bg-orange-500/10 animate-pulse'
                            : 'text-outline bg-surface-container-high'
                      }`}>
                        {model.status}
                      </span>
                    </div>

                    {model.status === 'UPDATING' && (
                      <div className="w-full bg-outline-variant h-1 rounded-full overflow-hidden mt-3 mb-2">
                        <div className="bg-orange-500 h-full transition-all duration-300" style={{ width: `${model.progress}%` }}></div>
                      </div>
                    )}

                    <div className="flex justify-between items-end mt-4 pt-2 border-t border-outline-variant/30">
                      <div>
                        <p className="text-[9px] text-outline uppercase font-bold leading-none">Last Trained</p>
                        <p className="text-xs font-semibold text-on-surface">{model.lastTrained}</p>
                      </div>
                      <button
                        onClick={() => handleRetrainModel(model.id, model.name)}
                        disabled={model.status === 'UPDATING'}
                        className={`px-3 py-1 bg-white border border-outline rounded text-xs font-semibold hover:bg-surface-container transition-colors ${
                          model.status === 'UPDATING' ? 'opacity-50 cursor-not-allowed text-outline' : 'text-on-surface'
                        }`}
                      >
                        {model.status === 'UPDATING' ? `${model.progress}%` : 'Retrain'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

          </div>

        </div>
      </main>
    </div>
  );
}
