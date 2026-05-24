import React, { useContext, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import Header from '../components/Header';
import { ClaimsContext, AuthContext } from '../App';

export default function CustomerPortal() {
  const { claims, refreshClaims } = useContext(ClaimsContext);
  const { user } = useContext(AuthContext);
  const navigate = useNavigate();

  useEffect(() => {
    refreshClaims();
  }, []);

  // Filter claims filed by this customer (or show all in demo if customer name matches or as generic list)
  const myClaims = claims.filter(c => 
    user.role === 'Customer' ? true : true // Show all for standard demo visibility
  );

  return (
    <div className="bg-background text-on-surface min-h-screen">
      <Sidebar />
      <Header searchPlaceholder="Search my submitted claims, vehicle reg..." />

      <main className="ml-[260px] pt-24 px-8 pb-12 min-h-screen">
        {/* Page Header */}
        <div className="mb-8 flex justify-between items-end">
          <div>
            <nav className="flex items-center gap-2 text-label-md text-on-surface-variant mb-2">
              <span className="text-outline">Dashboard</span>
              <span className="material-symbols-outlined text-[14px]">chevron_right</span>
              <span className="text-primary font-bold">Claims History</span>
            </nav>
            <h2 className="font-display-lg text-display-lg text-on-surface">My Claims List</h2>
            <p className="text-body-md text-on-surface-variant mt-1">Reviewing {myClaims.length} total claims found in current fiscal cycle.</p>
          </div>
          <div className="flex gap-3">
            <button className="px-4 py-2 bg-surface-container-highest border border-outline-variant rounded-lg text-label-md text-on-surface-variant flex items-center gap-2 hover:bg-surface-variant transition-colors">
              <span className="material-symbols-outlined text-[18px]">filter_list</span>
              Filters
            </button>
            <Link
              to="/customer/submit"
              className="px-4 py-2 bg-primary text-white rounded-lg text-label-md font-bold flex items-center gap-2 hover:bg-primary-container transition-colors shadow-sm"
            >
              <span className="material-symbols-outlined text-[18px]">add</span>
              File New Claim
            </Link>
          </div>
        </div>

        {/* AI Insights Banner */}
        <div className="ai-accent-card p-4 rounded-xl mb-6 shadow-sm border border-outline-variant flex items-center gap-4">
          <div className="bg-tertiary/10 p-2 rounded-lg">
            <span className="material-symbols-outlined text-tertiary">auto_awesome</span>
          </div>
          <div className="flex-1">
            <p className="text-label-md text-tertiary uppercase font-bold tracking-tight">AI Surveillance Active</p>
            <p className="text-body-sm text-on-surface-variant">The Vigilance Engine is parsing active intakes. Claims processed automatically within 4 hours average.</p>
          </div>
          <span className="text-tertiary font-label-md text-xs font-bold bg-tertiary/5 px-2.5 py-1 rounded-full border border-tertiary/20">Active</span>
        </div>

        {/* Claims Table */}
        <div className="bg-white rounded-xl border border-outline-variant shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-surface-container-low border-b border-outline-variant">
                  <th className="px-6 py-4 font-label-md text-label-md text-on-surface-variant uppercase tracking-wider">Claim ID</th>
                  <th className="px-6 py-4 font-label-md text-label-md text-on-surface-variant uppercase tracking-wider">Submission Date</th>
                  <th className="px-6 py-4 font-label-md text-label-md text-on-surface-variant uppercase tracking-wider">Vehicle Reg</th>
                  <th className="px-6 py-4 font-label-md text-label-md text-on-surface-variant uppercase tracking-wider">Claim Title</th>
                  <th className="px-6 py-4 font-label-md text-label-md text-on-surface-variant uppercase tracking-wider">Claim Amount</th>
                  <th className="px-6 py-4 font-label-md text-label-md text-on-surface-variant uppercase tracking-wider">Status</th>
                  <th className="px-6 py-4 font-label-md text-label-md text-on-surface-variant uppercase tracking-wider">Fraud Risk</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {myClaims.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="px-6 py-12 text-center text-on-surface-variant text-body-md">
                      You have not filed any claims yet. Click "File New Claim" to start.
                    </td>
                  </tr>
                ) : (
                  myClaims.map((claim) => (
                    <tr key={claim.id} className="hover:bg-surface-container-low transition-colors group">
                      <td className="px-6 py-4 font-bold text-primary">{claim.id}</td>
                      <td className="px-6 py-4 text-body-md text-on-surface-variant">{claim.date}</td>
                      <td className="px-6 py-4 text-body-md font-mono">{claim.vehicleReg}</td>
                      <td className="px-6 py-4 text-body-md max-w-xs truncate" title={claim.title}>{claim.title}</td>
                      <td className="px-6 py-4 text-body-md font-semibold">£{claim.amount.toLocaleString('en-GB', { minimumFractionDigits: 2 })}</td>
                      <td className="px-6 py-4">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-label-sm font-bold ${
                          claim.status === 'Approved' ? 'bg-tertiary/10 text-tertiary' :
                          claim.status === 'Rejected' ? 'bg-error/10 text-error' :
                          claim.status === 'Under Review' ? 'bg-secondary-container text-on-secondary-container' :
                          'bg-primary/10 text-primary'
                        }`}>
                          {claim.status}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <span className={`px-2.5 py-0.5 rounded text-white text-label-sm font-bold shadow-sm inline-flex items-center gap-1 ${
                          claim.riskLevel === 'High' ? 'bg-error' :
                          claim.riskLevel === 'Medium' ? 'bg-[#F59E0B]' :
                          'bg-tertiary'
                        }`}>
                          {claim.riskLevel} <span className="opacity-80 font-normal">{claim.fraudScore}%</span>
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Asymmetric Metrics Cards */}
        <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-gutter">
          <div className="bg-white p-6 rounded-xl border border-outline-variant shadow-sm md:col-span-2 overflow-hidden relative">
            <div className="relative z-10">
              <h3 className="font-headline-sm text-headline-sm mb-4">Regional Distribution</h3>
              <div className="h-48 flex items-end gap-3 px-4">
                <div className="flex-1 bg-surface-container-high rounded-t-lg transition-all hover:bg-primary-container group relative h-[60%]">
                  <div className="absolute -top-8 left-1/2 -translate-x-1/2 bg-on-surface text-white text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity">North</div>
                </div>
                <div className="flex-1 bg-surface-container-high rounded-t-lg transition-all hover:bg-primary-container group relative h-[85%]">
                  <div className="absolute -top-8 left-1/2 -translate-x-1/2 bg-on-surface text-white text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity">Central</div>
                </div>
                <div className="flex-1 bg-primary rounded-t-lg transition-all hover:bg-primary-container group relative h-[45%]">
                  <div className="absolute -top-8 left-1/2 -translate-x-1/2 bg-on-surface text-white text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity">South</div>
                </div>
                <div className="flex-1 bg-surface-container-high rounded-t-lg transition-all hover:bg-primary-container group relative h-[70%]">
                  <div className="absolute -top-8 left-1/2 -translate-x-1/2 bg-on-surface text-white text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity">East</div>
                </div>
                <div className="flex-1 bg-surface-container-high rounded-t-lg transition-all hover:bg-primary-container group relative h-[30%]">
                  <div className="absolute -top-8 left-1/2 -translate-x-1/2 bg-on-surface text-white text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity">West</div>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-primary p-6 rounded-xl shadow-lg flex flex-col justify-between text-white relative overflow-hidden">
            <div className="relative z-10">
              <div className="w-12 h-12 bg-white/20 rounded-lg flex items-center justify-center mb-6">
                <span className="material-symbols-outlined text-[28px]">speed</span>
              </div>
              <h3 className="font-headline-sm text-headline-sm mb-2">Processing Time</h3>
              <p className="text-primary-fixed text-body-md">Currently <span className="font-bold text-white">4.2 hours</span> ahead of SLA targets. Optimized via AI triage.</p>
            </div>
            <div className="relative z-10 mt-6 pt-6 border-t border-white/20">
              <p className="text-label-sm uppercase tracking-widest opacity-70">Status Update</p>
              <p className="text-headline-md font-bold">OPTIMIZED</p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
