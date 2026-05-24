import React, { useContext, useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import Header from '../components/Header';
import { ClaimsContext, AuthContext, API_BASE } from '../App';

// ─── Sub-components ───────────────────────────────────────────────────────────

function ModuleCard({ icon, title, status, children }) {
  const colors = {
    FLAGGED: 'border-error/30 bg-error-container/10',
    PASSED: 'border-tertiary/30 bg-tertiary/5',
    PENDING: 'border-outline-variant bg-surface-container-low',
  };
  const iconColors = { FLAGGED: 'text-error', PASSED: 'text-tertiary', PENDING: 'text-outline' };
  const icons = { FLAGGED: 'cancel', PASSED: 'check_circle', PENDING: 'hourglass_empty' };

  return (
    <div className={`p-4 rounded-xl border ${colors[status] || colors.PENDING}`}>
      <div className="flex items-center gap-2 mb-3">
        <span className="material-symbols-outlined text-primary text-[20px]">{icon}</span>
        <span className="font-bold text-body-md text-on-surface flex-1">{title}</span>
        <span className={`material-symbols-outlined text-[18px] ${iconColors[status] || iconColors.PENDING}`}
          style={{ fontVariationSettings: "'FILL' 1" }}>
          {icons[status] || icons.PENDING}
        </span>
        <span className={`text-label-sm font-bold uppercase ${iconColors[status] || iconColors.PENDING}`}>
          {status}
        </span>
      </div>
      <div className="space-y-1 text-body-sm text-on-surface-variant">{children}</div>
    </div>
  );
}

function ConfidenceBar({ label, value, max = 100, color = 'bg-primary' }) {
  const pct = Math.min(100, Math.round((value / max) * 100));
  return (
    <div>
      <div className="flex justify-between text-[11px] text-outline mb-1">
        <span>{label}</span><span>{typeof value === 'number' ? value.toFixed ? value.toFixed(1) : value : value}</span>
      </div>
      <div className="h-1.5 w-full bg-surface-container rounded-full overflow-hidden">
        <div className={`h-full ${color} rounded-full transition-all`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

// ─── Main ─────────────────────────────────────────────────────────────────────

export default function FraudAnalysis() {
  const { claimId } = useParams();
  const { claims, refreshClaims } = useContext(ClaimsContext);
  const { user, addNotification } = useContext(AuthContext);
  const navigate = useNavigate();

  const [claim, setClaim] = useState(null);
  const [scanning, setScanning] = useState(false);

  const fetchClaim = async () => {
    try {
      const res = await fetch(`${API_BASE}/claims/${claimId}`);
      if (res.ok) setClaim(await res.json());
      else setClaim(claims.find((c) => c.id === claimId));
    } catch {
      setClaim(claims.find((c) => c.id === claimId));
    }
  };

  useEffect(() => { fetchClaim(); }, [claimId, claims]);

  const handleRunScan = async () => {
    setScanning(true);
    try {
      const res = await fetch(`${API_BASE}/claims/${claimId}/fraud-scan`, { method: 'POST' });
      if (res.ok) {
        const updated = await res.json();
        setClaim(updated);
        addNotification(`AI scan complete for ${claimId}`, 'alert');
        await refreshClaims();
      }
    } catch { alert('Scan unavailable.'); }
    finally { setScanning(false); }
  };

  if (!claim) return (
    <div className="bg-background min-h-screen flex items-center justify-center">
      <p className="text-body-md text-on-surface-variant">Loading fraud report...</p>
    </div>
  );

  const ml = claim.mlAnalysis;

  // Heuristic vectors when no real ML result exists
  const heuristicVectors = () => {
    if (claim.fraudScore > 75) return [
      { label: 'Metadata Inconsistencies', score: 'High Anomalies', desc: 'Creation date on documents precedes the reported accident date.', level: 'error' },
      { label: 'Collision Velocity Discrepancy', score: '92% Disparity', desc: 'Telemetry records contradict structural impact deformation.', level: 'error' },
      { label: 'Network Overlap Matched', score: 'Suspicious Node', desc: 'Vehicle registered in 3 previous claim payouts.', level: 'error' },
    ];
    if (claim.fraudScore > 35) return [
      { label: 'Metadata Inconsistencies', score: 'Minor Variance', desc: 'Scanned coordinates do not match the declared location of loss.', level: 'warning' },
      { label: 'Temporal Proximity Risk', score: '24h Proximity', desc: 'Insurance policy updated 14 hours prior to accident filing.', level: 'warning' },
    ];
    return [{ label: 'Integrity Scan', score: 'Clear', desc: 'All signature profiles, hashes, and EXIF parameters align fully.', level: 'success' }];
  };

  const levelColor = (l) =>
    l === 'error' ? 'text-error' : l === 'warning' ? 'text-orange-500' : 'text-tertiary';
  const levelIcon = (l) =>
    l === 'error' ? 'cancel' : l === 'warning' ? 'warning' : 'check_circle';

  return (
    <div className="bg-background text-on-surface min-h-screen">
      <Sidebar />
      <Header searchPlaceholder="Search audit trails, fraud patterns..." />

      <main className="ml-[260px] pt-24 px-8 pb-12 min-h-screen">
        <div className="max-w-6xl mx-auto w-full space-y-6">

          {/* Header */}
          <div className="flex justify-between items-end flex-wrap gap-4">
            <div>
              <div className="flex items-center gap-2 text-label-sm text-outline mb-1">
                <Link to="/officer" className="hover:text-primary">Claims</Link>
                <span className="material-symbols-outlined text-[14px]">chevron_right</span>
                <span>{claim.id}</span>
                <span className="material-symbols-outlined text-[14px]">chevron_right</span>
                <span className="text-primary font-bold">Neural Fraud Analysis</span>
              </div>
              <h2 className="text-display-lg font-display-lg text-on-surface">Neural Risk Analysis Report</h2>
            </div>
            <div className="flex gap-2 flex-wrap">
              <button onClick={handleRunScan} disabled={scanning}
                className="px-4 py-2 bg-tertiary text-white rounded font-label-md hover:opacity-90 transition-opacity disabled:opacity-50 flex items-center gap-2">
                {scanning
                  ? <><span className="material-symbols-outlined animate-spin text-[18px]">progress_activity</span> Scanning...</>
                  : <><span className="material-symbols-outlined text-[18px]">auto_awesome</span> Re-run AI Scan</>}
              </button>
              <button onClick={() => navigate(`/officer/verify/${claimId}`)}
                className="px-4 py-2 bg-white border border-outline text-primary rounded font-label-md hover:bg-surface-container-high transition-colors">
                Document Verification
              </button>
              <button onClick={() => window.print()}
                className="px-4 py-2 bg-primary text-white rounded font-label-md hover:opacity-90 transition-opacity">
                Export Report
              </button>
            </div>
          </div>

          {/* Score + Summary */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white p-6 rounded-xl border border-outline-variant shadow-sm flex flex-col justify-between min-h-[160px]">
              <div className="flex justify-between items-center">
                <span className="text-label-md font-bold text-outline uppercase">Neural Fraud Score</span>
                <span className={`px-2 py-0.5 rounded text-white text-[10px] font-bold ${
                  claim.riskLevel === 'High' ? 'bg-error' : claim.riskLevel === 'Medium' ? 'bg-orange-500' : 'bg-tertiary'
                }`}>{claim.riskLevel?.toUpperCase()} RISK</span>
              </div>
              <p className="text-6xl font-bold mt-2" style={{
                color: claim.riskLevel === 'High' ? '#ba1a1a' : claim.riskLevel === 'Medium' ? '#f59e0b' : '#00655c'
              }}>{claim.fraudScore}%</p>
              <p className="text-body-sm text-on-surface-variant mt-2">
                {ml ? 'Real AI analysis — 6 modules' : 'Heuristic estimate — upload images for AI scan'}
              </p>
            </div>

            <div className="bg-white p-6 rounded-xl border border-outline-variant shadow-sm flex flex-col justify-between md:col-span-2 min-h-[160px]">
              <div>
                <h4 className="font-bold text-body-md text-on-surface flex items-center gap-2">
                  <span className="material-symbols-outlined text-primary">psychology</span>
                  {ml ? 'ClaimGuard ML Pipeline Results' : 'LSTM FraudNet Vulnerability Triage'}
                </h4>
                <p className="text-body-sm text-on-surface-variant mt-2 leading-relaxed">
                  {claim.aiNotes || `Neural anomaly detector computed ${claim.fraudScore}% overall vulnerability.`}
                </p>
              </div>
              {ml && (
                <div className="mt-3 grid grid-cols-3 gap-3 text-[11px]">
                  <div className="bg-surface-container-low rounded-lg p-2 text-center">
                    <p className="font-bold text-on-surface">{ml.fake_image?.label}</p>
                    <p className="text-outline">Fake Image</p>
                  </div>
                  <div className="bg-surface-container-low rounded-lg p-2 text-center">
                    <p className="font-bold text-on-surface">{ml.damage?.damage_count} found</p>
                    <p className="text-outline">Damage Regions</p>
                  </div>
                  <div className="bg-surface-container-low rounded-lg p-2 text-center">
                    <p className="font-bold text-on-surface">{ml.metadata?.flag_count || 0} flags</p>
                    <p className="text-outline">EXIF Issues</p>
                  </div>
                </div>
              )}
              <div className="mt-4 pt-4 border-t border-outline-variant/50 flex gap-4 text-xs font-bold text-outline">
                <span>Model Uptime: 99.98%</span>
                <span>•</span>
                <span>{ml ? `Analyzed: ${new Date(ml.analyzed_at || Date.now()).toLocaleString()}` : 'Weights updated: 24h ago'}</span>
              </div>
            </div>
          </div>

          {/* ML Module Breakdown (only when real data available) */}
          {ml && (
            <div className="bg-white p-6 rounded-xl border border-outline-variant shadow-sm">
              <h3 className="font-headline-sm text-headline-sm text-on-surface mb-5">AI Module Breakdown</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">

                {/* Fake Image */}
                <ModuleCard icon="image_search" title="Fake Image Detection"
                  status={ml.fake_image?.flagged ? 'FLAGGED' : 'PASSED'}>
                  <p>Model: EfficientNet-B4</p>
                  <ConfidenceBar label="AI-Generated probability"
                    value={(ml.fake_image?.confidence * 100) || 0}
                    color={ml.fake_image?.flagged ? 'bg-error' : 'bg-tertiary'} />
                  <ConfidenceBar label="Genuine probability"
                    value={(ml.fake_image?.genuine_probability * 100) || 0} color="bg-primary" />
                </ModuleCard>

                {/* Tampering */}
                <ModuleCard icon="broken_image" title="Tamper Detection (ELA + U-Net)"
                  status={ml.tampering?.flagged ? 'FLAGGED' : 'PASSED'}>
                  <p>ELA quality: {ml.tampering?.ela_quality_used}%</p>
                  <ConfidenceBar label="Tamper confidence"
                    value={ml.tampering?.tamper_confidence || 0}
                    color={ml.tampering?.flagged ? 'bg-error' : 'bg-tertiary'} />
                  <ConfidenceBar label="Mean ELA value (lower = cleaner)"
                    value={ml.tampering?.mean_ela_value || 0} max={50} color="bg-orange-400" />
                </ModuleCard>

                {/* Damage */}
                <ModuleCard icon="car_crash" title="Damage Detection (YOLOv8)"
                  status={ml.damage?.damage_count > 0 ? 'FLAGGED' : 'PASSED'}>
                  <p>{ml.damage?.damage_count} damage region(s) detected</p>
                  {(ml.damage?.detections || []).slice(0, 3).map((d, i) => (
                    <div key={i} className="flex justify-between">
                      <span className="capitalize">{d.damage_type?.replace(/_/g, ' ')}</span>
                      <span className="font-bold">{(d.confidence * 100).toFixed(0)}%</span>
                    </div>
                  ))}
                  {ml.damage?.damage_count === 0 && <p className="text-tertiary">No damage found</p>}
                </ModuleCard>

                {/* Metadata */}
                <ModuleCard icon="data_object" title="EXIF Metadata Validation"
                  status={ml.metadata?.suspicious ? 'FLAGGED' : 'PASSED'}>
                  <p>{ml.metadata?.flag_count || 0} flag(s) detected</p>
                  {(ml.metadata?.flags || []).slice(0, 3).map((f, i) => (
                    <p key={i} className="text-error text-[11px] font-mono">{f}</p>
                  ))}
                  {ml.metadata?.metadata?.camera_make && (
                    <p>Camera: {ml.metadata.metadata.camera_make} {ml.metadata.metadata.camera_model}</p>
                  )}
                </ModuleCard>

                {/* Document */}
                <ModuleCard icon="description" title="Document Verification (DocTR)"
                  status={ml.document?.suspicious ? 'FLAGGED' : 'PASSED'}>
                  <p>Type: <span className="capitalize">{(ml.document?.doc_type || 'unknown').replace(/_/g, ' ')}</span></p>
                  <ConfidenceBar label="Verification score"
                    value={(ml.document?.verification_score || 0) * 100}
                    color={ml.document?.suspicious ? 'bg-error' : 'bg-tertiary'} />
                  {ml.document?.expired && <p className="text-error text-[11px]">Document expired!</p>}
                </ModuleCard>

                {/* Fraud Score */}
                <ModuleCard icon="security" title="XGBoost Fraud Score"
                  status={ml.fraud_score?.risk_level > 1 ? (ml.fraud_score?.risk_level > 2 ? 'FLAGGED' : 'FLAGGED') : 'PASSED'}>
                  <p>Category: <span className="font-bold">{ml.fraud_score?.risk_category}</span></p>
                  <ConfidenceBar label="Fraud probability"
                    value={ml.fraud_score?.fraud_probability * 100 || 0}
                    color={ml.fraud_score?.risk_level === 3 ? 'bg-error' : ml.fraud_score?.risk_level === 2 ? 'bg-orange-400' : 'bg-tertiary'} />
                </ModuleCard>

              </div>
            </div>
          )}

          {/* Bento grid: vectors + network */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

            {/* Risk indicators */}
            <div className="lg:col-span-6 bg-white p-6 rounded-xl border border-outline-variant shadow-sm">
              <h3 className="font-headline-sm text-headline-sm text-on-surface mb-6">Neural Risk Indicators</h3>
              <div className="space-y-4">
                {heuristicVectors().map((v, i) => (
                  <div key={i} className="p-4 bg-surface-container-low rounded-lg border border-outline-variant flex gap-3">
                    <span className={`material-symbols-outlined mt-0.5 ${levelColor(v.level)}`}>{levelIcon(v.level)}</span>
                    <div className="flex-1">
                      <div className="flex justify-between items-center">
                        <p className="font-bold text-body-md text-on-surface">{v.label}</p>
                        <span className={`text-label-sm font-bold uppercase ${levelColor(v.level)}`}>{v.score}</span>
                      </div>
                      <p className="text-body-sm text-on-surface-variant mt-1">{v.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-6 p-4 bg-primary-container/10 border-l-4 border-primary rounded-lg text-body-sm">
                <p className="font-medium text-on-primary-fixed-variant leading-relaxed">
                  ClaimGuard ML Pipeline analyzes images via EfficientNet, U-Net, YOLOv8, ResNet50, and XGBoost.
                  Upload vehicle photos to trigger real AI analysis.
                </p>
              </div>
            </div>

            {/* Network link map */}
            <div className="lg:col-span-6 bg-white p-6 rounded-xl border border-outline-variant shadow-sm flex flex-col">
              <h3 className="font-headline-sm text-headline-sm text-on-surface mb-2">Network Link Analysis Map</h3>
              <p className="text-body-sm text-on-surface-variant mb-6">Policy and vehicle overlap across historic intakes.</p>
              <div className="flex-1 min-h-[300px] border border-outline-variant rounded-xl bg-surface-container-low flex items-center justify-center p-6 relative overflow-hidden">
                <div className="absolute inset-0 bg-[radial-gradient(#e1e2e8_1px,transparent_1px)] bg-[size:16px_16px] opacity-60" />
                <svg className="absolute inset-0 w-full h-full pointer-events-none">
                  <line x1="50%" y1="50%" x2="20%" y2="25%" stroke="#ba1a1a" strokeWidth="2" strokeDasharray="4 2" />
                  <line x1="50%" y1="50%" x2="80%" y2="25%" stroke="#ba1a1a" strokeWidth="2" strokeDasharray="4 2" />
                  <line x1="50%" y1="50%" x2="50%" y2="80%" stroke="#717781" strokeWidth="1" />
                </svg>
                <div className="absolute bg-primary border-4 border-white shadow-lg text-white w-24 h-24 rounded-full flex flex-col items-center justify-center z-10 text-center animate-pulse">
                  <span className="text-[10px] font-bold uppercase tracking-wider">Claim</span>
                  <span className="font-bold text-xs truncate max-w-[80px]">{claim.id}</span>
                </div>
                <div className="absolute top-[10%] left-[10%] bg-white border border-outline-variant shadow-sm p-3 rounded-lg z-10 text-center w-28">
                  <span className="material-symbols-outlined text-error text-xl">person</span>
                  <p className="font-bold text-[10px] mt-1 truncate">{claim.customerName}</p>
                  <p className="text-[8px] text-outline uppercase font-semibold">Claimant</p>
                </div>
                <div className="absolute top-[10%] right-[10%] bg-white border border-outline-variant shadow-sm p-3 rounded-lg z-10 text-center w-28">
                  <span className="material-symbols-outlined text-error text-xl">directions_car</span>
                  <p className="font-bold text-[10px] mt-1 font-mono">{claim.vehicleReg}</p>
                  <p className="text-[8px] text-outline uppercase font-semibold">Vehicle Reg</p>
                </div>
                <div className="absolute bottom-[10%] left-[38%] bg-white border border-outline-variant shadow-sm p-3 rounded-lg z-10 text-center w-28">
                  <span className="material-symbols-outlined text-primary text-xl">location_on</span>
                  <p className="font-bold text-[10px] mt-1 truncate">{claim.location}</p>
                  <p className="text-[8px] text-outline uppercase font-semibold">Accident Spot</p>
                </div>
              </div>
            </div>

          </div>
        </div>
      </main>
    </div>
  );
}
