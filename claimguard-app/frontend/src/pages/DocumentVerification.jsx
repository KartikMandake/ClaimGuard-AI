import React, { useContext, useEffect, useState, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import Header from '../components/Header';
import { ClaimsContext, AuthContext, API_BASE } from '../App';

const DOC_TABS = [
  { key: 'policy', label: 'Insurance Policy' },
  { key: 'rc', label: 'Vehicle RC' },
  { key: 'dl', label: 'Driving Licence' },
  { key: 'fir', label: 'FIR Copy' },
];

export default function DocumentVerification() {
  const { claimId } = useParams();
  const { claims, refreshClaims } = useContext(ClaimsContext);
  const { user, addNotification } = useContext(AuthContext);
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const [claim, setClaim] = useState(null);
  const [activeTab, setActiveTab] = useState('policy');
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  // Per-tab uploaded doc state
  const [tabFiles, setTabFiles] = useState({});
  const [tabResults, setTabResults] = useState({});
  const [uploadingTab, setUploadingTab] = useState(null);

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

  if (!claim) return (
    <div className="bg-background text-on-surface min-h-screen flex items-center justify-center">
      <p className="text-body-md text-on-surface-variant">Loading claim details...</p>
    </div>
  );

  const handleDocUpload = async (file) => {
    if (!file) return;
    setTabFiles((p) => ({ ...p, [activeTab]: file }));
    setUploadingTab(activeTab);

    const form = new FormData();
    form.append('document', file);

    try {
      const res = await fetch(`${ML_SERVICE_URL}/analyze/document`, { method: 'POST', body: form });
      if (res.ok) {
        const result = await res.json();
        setTabResults((p) => ({ ...p, [activeTab]: result }));
        addNotification(`Document analyzed: ${file.name}`, 'info');
      }
    } catch {
      // ML service offline — just show the file name
    } finally {
      setUploadingTab(null);
    }
  };

  const handleToggleStep = async (stepKey, currentVal) => {
    const next = currentVal === 'PENDING' ? 'PASSED' : currentVal === 'PASSED' ? 'FLAGGED' : 'PENDING';
    try {
      const res = await fetch(`${API_BASE}/claims/${claimId}/verify-step`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ step: stepKey, result: next }),
      });
      if (res.ok) { await refreshClaims(); fetchClaim(); addNotification(`${stepKey} → ${next}`, 'info'); }
    } catch {
      setClaim((p) => ({
        ...p,
        verificationChecklist: { ...p.verificationChecklist, [stepKey]: next },
      }));
    }
  };

  const handleFullAIScan = async () => {
    setLoading(true);
    try {
      const form = new FormData();
      // Attach first available uploaded doc
      const docEntry = Object.values(tabFiles)[0];
      if (docEntry) form.append('document', docEntry);

      const res = await fetch(`${API_BASE}/claims/${claimId}/fraud-scan`, { method: 'POST', body: form });
      if (res.ok) {
        const updated = await res.json();
        setClaim(updated);
        await refreshClaims();
        addNotification(`Full AI scan complete for ${claimId}`, 'alert');
      }
    } catch { alert('Backend scan unavailable.'); }
    finally { setLoading(false); }
  };

  const handleStatusChange = async (newStatus) => {
    setActionLoading(true);
    try {
      const res = await fetch(`${API_BASE}/claims/${claimId}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus, investigatorId: user?.id, investigatorName: user?.name }),
      });
      if (res.ok) { addNotification(`Claim ${claimId} → ${newStatus}`, newStatus === 'Approved' ? 'info' : 'alert'); await refreshClaims(); navigate('/officer'); }
    } catch { navigate('/officer'); }
    finally { setActionLoading(false); }
  };

  const checklistItems = [
    { key: 'authenticityScan', label: 'Authenticity Scan', desc: 'QR code match and issuer database cross-check' },
    { key: 'fontConsistency', label: 'Font Consistency', desc: 'Typography analysis for atypical character spacing' },
    { key: 'signaturePresence', label: 'Signature Presence', desc: 'Wet-ink signature detection and orientation' },
    { key: 'tamperingIndicators', label: 'Tampering Indicators', desc: 'Pixel-shift detection near numeric fields' },
    { key: 'dateValidityCheck', label: 'Date Validity Check', desc: 'Policy active on date of accident losses' },
  ];

  const currentTabFile = tabFiles[activeTab];
  const currentTabResult = tabResults[activeTab];
  const isUploadingCurrentTab = uploadingTab === activeTab;

  // Use ML_SERVICE_URL directly for document analysis (bypass Node backend)
  const ML_SERVICE_URL = 'http://localhost:8000';

  return (
    <div className="bg-background text-on-surface h-screen overflow-hidden flex">
      <Sidebar />
      <main className="flex-1 ml-[260px] flex flex-col h-screen overflow-hidden">
        <Header searchPlaceholder="Search document categories, claim IDs..." />
        <div className="flex-1 overflow-y-auto p-8 space-y-6">

          {/* Top bar */}
          <div className="flex flex-wrap justify-between items-end gap-4">
            <div>
              <div className="flex items-center gap-2 text-label-sm text-outline mb-1">
                <Link to="/officer" className="hover:text-primary">Claims</Link>
                <span className="material-symbols-outlined text-[14px]">chevron_right</span>
                <span className="text-on-surface">{claim.id}</span>
                <span className="material-symbols-outlined text-[14px]">chevron_right</span>
                <span className="text-primary font-bold">Document Verification</span>
              </div>
              <h2 className="text-display-lg font-display-lg text-on-surface">Document Verification Module</h2>
            </div>
            <div className="flex gap-2 flex-wrap">
              <button onClick={() => navigate(`/officer/fraud/${claimId}`)}
                className="px-4 py-2 bg-white border border-outline text-primary rounded font-label-md hover:bg-surface-container-high transition-colors">
                Fraud Analysis
              </button>
              <button onClick={handleFullAIScan} disabled={loading}
                className="px-4 py-2 bg-tertiary text-white rounded font-label-md hover:opacity-90 disabled:opacity-50 flex items-center gap-2">
                {loading
                  ? <><span className="material-symbols-outlined animate-spin text-[18px]">progress_activity</span> Scanning...</>
                  : <><span className="material-symbols-outlined text-[18px]">auto_awesome</span> AI Forensic Scan</>}
              </button>
              <button onClick={() => handleStatusChange('Approved')} disabled={actionLoading}
                className="px-4 py-2 bg-[#008075] text-white rounded font-label-md hover:brightness-110">Approve</button>
              <button onClick={() => handleStatusChange('Rejected')} disabled={actionLoading}
                className="px-4 py-2 bg-error text-white rounded font-label-md hover:brightness-110">Reject</button>
            </div>
          </div>

          <div className="grid grid-cols-12 gap-6 items-stretch">

            {/* Left: Document tabs + upload */}
            <section className="col-span-12 lg:col-span-6 flex flex-col bg-white border border-outline-variant rounded-xl shadow-sm overflow-hidden min-h-[500px]">
              {/* Tabs */}
              <div className="bg-surface-container flex border-b border-outline-variant overflow-x-auto">
                {DOC_TABS.map((t) => (
                  <button key={t.key} onClick={() => setActiveTab(t.key)}
                    className={`px-5 py-4 font-bold border-b-2 text-label-md transition-all whitespace-nowrap ${
                      activeTab === t.key
                        ? 'text-primary border-primary bg-white'
                        : 'text-on-surface-variant hover:text-primary border-transparent'
                    }`}>
                    {t.label}
                    {tabFiles[t.key] && (
                      <span className="ml-2 w-2 h-2 rounded-full bg-tertiary inline-block align-middle" />
                    )}
                  </button>
                ))}
              </div>

              <div className="flex-1 p-6 flex flex-col gap-4 overflow-y-auto">
                {/* Upload zone */}
                <input ref={fileInputRef} type="file" className="hidden" accept="image/*,.pdf"
                  onChange={(e) => handleDocUpload(e.target.files[0])} />
                <div
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => { e.preventDefault(); handleDocUpload(e.dataTransfer.files[0]); }}
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-outline-variant rounded-xl p-8 flex flex-col items-center justify-center bg-background group hover:border-primary transition-colors cursor-pointer text-center">
                  {isUploadingCurrentTab ? (
                    <><span className="material-symbols-outlined text-primary text-4xl animate-spin mb-3">progress_activity</span>
                      <p className="text-body-md text-on-surface-variant">Analyzing document...</p></>
                  ) : (
                    <>
                      <span className="material-symbols-outlined text-primary text-4xl mb-3">cloud_upload</span>
                      <p className="font-headline-sm text-on-surface mb-1">
                        {currentTabFile ? currentTabFile.name : 'Drop document to upload & analyze'}
                      </p>
                      <p className="text-body-md text-on-surface-variant mb-4">PDF, PNG, JPG (Max 10MB)</p>
                      <button className="px-4 py-2 bg-surface-container-high border border-outline-variant text-on-surface rounded font-label-md group-hover:bg-primary group-hover:text-white transition-all">
                        {currentTabFile ? 'Replace File' : 'Select File'}
                      </button>
                    </>
                  )}
                </div>

                {/* OCR result */}
                {currentTabResult && (
                  <div className="border border-outline-variant rounded-xl overflow-hidden">
                    <div className="bg-surface-container px-4 py-3 border-b border-outline-variant flex items-center justify-between">
                      <span className="text-label-md font-bold text-on-surface flex items-center gap-2">
                        <span className="material-symbols-outlined text-tertiary text-[18px]">document_scanner</span>
                        AI Document Analysis
                      </span>
                      <span className={`text-label-sm font-bold px-2 py-0.5 rounded uppercase ${
                        currentTabResult.suspicious
                          ? 'bg-error-container text-on-error-container'
                          : 'bg-tertiary/10 text-tertiary'
                      }`}>
                        {currentTabResult.suspicious ? 'SUSPICIOUS' : 'CLEAN'}
                      </span>
                    </div>
                    <div className="p-4 space-y-3 text-body-sm">
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <p className="text-label-sm text-outline">Document Type</p>
                          <p className="font-medium capitalize text-on-surface">
                            {(currentTabResult.doc_type || 'unknown').replace(/_/g, ' ')}
                          </p>
                        </div>
                        <div>
                          <p className="text-label-sm text-outline">Verification Score</p>
                          <p className={`font-bold ${currentTabResult.verification_score > 0.6 ? 'text-tertiary' : 'text-error'}`}>
                            {((currentTabResult.verification_score || 0) * 100).toFixed(0)}%
                          </p>
                        </div>
                      </div>
                      {currentTabResult.extracted_text && (
                        <div>
                          <p className="text-label-sm text-outline mb-1">Extracted Text (OCR)</p>
                          <div className="bg-surface-container-low rounded-lg p-3 text-[11px] font-mono text-on-surface-variant max-h-[80px] overflow-y-auto">
                            {currentTabResult.extracted_text}
                          </div>
                        </div>
                      )}
                      {currentTabResult.flags?.length > 0 && (
                        <div>
                          <p className="text-label-sm text-outline mb-1">Flags</p>
                          {currentTabResult.flags.map((f, i) => (
                            <p key={i} className="text-error text-[11px] font-mono">{f}</p>
                          ))}
                        </div>
                      )}
                      {currentTabResult.expired && (
                        <div className="bg-error-container/20 border border-error/30 rounded p-2 text-error text-[11px] font-bold">
                          ⚠ Document expired — {currentTabResult.expiry_dates?.join(', ')}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Metadata context */}
                {!currentTabResult && (
                  <div className="p-4 bg-surface-container-low rounded-lg border border-outline-variant">
                    <div className="flex items-center gap-2 mb-3">
                      <span className="material-symbols-outlined text-primary text-[18px]">info</span>
                      <span className="text-label-md font-bold text-on-surface">Document Context</span>
                    </div>
                    <div className="grid grid-cols-2 gap-4 text-body-sm">
                      <div>
                        <p className="text-label-sm text-outline">Category</p>
                        <p className="text-on-surface font-medium capitalize">{activeTab} Verification Scan</p>
                      </div>
                      <div>
                        <p className="text-label-sm text-outline">Submission State</p>
                        <p className={`font-bold ${currentTabFile ? 'text-tertiary' : 'text-outline'}`}>
                          {currentTabFile ? 'UPLOADED' : 'AWAITING'}
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </section>

            {/* Right: Checklist + AI notes */}
            <section className="col-span-12 lg:col-span-6 flex flex-col gap-6">

              {/* Score summary */}
              <div className="ai-card-accent p-6 rounded-xl shadow-sm border border-outline-variant flex justify-between items-center">
                <div>
                  <h3 className="text-headline-sm font-headline-sm text-on-surface">AI Verification Analysis</h3>
                  <p className="text-body-md text-on-surface-variant">Computed confidence based on forensic scanning</p>
                </div>
                <div className="flex flex-col items-end">
                  <span className="text-[32px] font-bold text-tertiary">{100 - claim.fraudScore}%</span>
                  <span className={`text-label-sm font-bold px-2 py-0.5 rounded uppercase ${
                    claim.fraudScore > 75 ? 'bg-error-container text-on-error-container' :
                    claim.fraudScore > 35 ? 'bg-[#F59E0B]/20 text-[#D97706]' :
                    'bg-tertiary-fixed text-on-tertiary-fixed-variant'
                  }`}>
                    {claim.riskLevel === 'Low' ? 'HIGH TRUST' : claim.riskLevel === 'Medium' ? 'NEUTRAL' : 'FLAGGED'}
                  </span>
                </div>
              </div>

              {/* Checklist */}
              <div className="bg-white border border-outline-variant rounded-xl shadow-sm flex-1 overflow-hidden flex flex-col">
                <div className="px-6 py-4 border-b border-outline-variant bg-surface-container-lowest flex justify-between items-center">
                  <span className="text-label-md font-bold uppercase text-outline">Forensic Checklist</span>
                  <span className="text-label-sm text-on-surface-variant italic">Click to toggle</span>
                </div>
                <div className="p-6 space-y-4 flex-1 overflow-y-auto">
                  {checklistItems.map((item) => {
                    const status = claim.verificationChecklist?.[item.key] || 'PENDING';
                    return (
                      <div key={item.key} onClick={() => handleToggleStep(item.key, status)}
                        className={`flex items-center justify-between p-4 rounded-lg border cursor-pointer hover:shadow-sm transition-all ${
                          status === 'PASSED' ? 'bg-tertiary/5 border-tertiary/20' :
                          status === 'FLAGGED' ? 'bg-error-container/30 border-error/20' :
                          'bg-surface-container-low border-outline-variant'
                        }`}>
                        <div className="flex items-center gap-4">
                          <div className={`h-8 w-8 rounded-full flex items-center justify-center ${
                            status === 'PASSED' ? 'bg-tertiary/10 text-tertiary' :
                            status === 'FLAGGED' ? 'bg-error/10 text-error' :
                            'bg-outline-variant/20 text-outline'
                          }`}>
                            <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>
                              {status === 'PASSED' ? 'check_circle' : status === 'FLAGGED' ? 'warning' : 'hourglass_empty'}
                            </span>
                          </div>
                          <div>
                            <p className={`text-body-md font-bold ${status === 'FLAGGED' ? 'text-error' : 'text-on-surface'}`}>{item.label}</p>
                            <p className="text-body-sm text-on-surface-variant">{item.desc}</p>
                          </div>
                        </div>
                        <span className={`text-label-sm font-bold uppercase ${
                          status === 'PASSED' ? 'text-tertiary' : status === 'FLAGGED' ? 'text-error' : 'text-outline'
                        }`}>{status}</span>
                      </div>
                    );
                  })}
                </div>
                <div className="p-6 bg-on-tertiary-fixed-variant text-white border-t border-outline-variant font-body-sm">
                  <h4 className="text-label-md font-bold mb-2 flex items-center gap-2">
                    <span className="material-symbols-outlined text-[18px]">psychology</span>
                    AI INVESTIGATOR NOTES
                  </h4>
                  <p className="opacity-90 leading-relaxed">{claim.aiNotes}</p>
                </div>
              </div>
            </section>

          </div>
        </div>
      </main>
    </div>
  );
}
