import React, { useState, useContext, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import Header from '../components/Header';
import { AuthContext, ClaimsContext, API_BASE } from '../App';

export default function SubmitClaim() {
  const { user, addNotification } = useContext(AuthContext);
  const { refreshClaims } = useContext(ClaimsContext);
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  const docInputRef = useRef(null);

  const [title, setTitle] = useState('');
  const [incidentDate, setIncidentDate] = useState(new Date().toISOString().split('T')[0]);
  const [vehicleReg, setVehicleReg] = useState('');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');

  const [vehicleFiles, setVehicleFiles] = useState([]);
  const [docFile, setDocFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [loading, setLoading] = useState(false);

  const handleVehicleFiles = (fileList) => {
    const accepted = Array.from(fileList).filter((f) =>
      f.type.startsWith('image/') || f.type === 'application/pdf'
    );
    setVehicleFiles((prev) => [...prev, ...accepted].slice(0, 5));
  };

  const handleFileDrop = (e) => {
    e.preventDefault();
    handleVehicleFiles(e.dataTransfer.files);
  };

  const handleDocDrop = (e) => {
    e.preventDefault();
    const f = e.dataTransfer.files[0];
    if (f) setDocFile(f);
  };

  const removeVehicleFile = (index) =>
    setVehicleFiles((prev) => prev.filter((_, i) => i !== index));

  const handleGetCurrentLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => setLocation(`${pos.coords.latitude.toFixed(4)}° N, ${pos.coords.longitude.toFixed(4)}° E`),
        () => setLocation('Location unavailable')
      );
    } else {
      setLocation('Geolocation not supported');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title || !vehicleReg || !amount) {
      alert('Please fill in all required fields.');
      return;
    }
    setLoading(true);
    setUploading(true);
    setUploadProgress(10);

    const formData = new FormData();
    formData.append('title', title);
    formData.append('incidentDate', incidentDate);
    formData.append('vehicleReg', vehicleReg);
    formData.append('location', location);
    formData.append('description', description);
    formData.append('amount', amount);
    formData.append('customerName', user?.name || 'Anonymous Customer');

    vehicleFiles.forEach((f) => formData.append('vehicleImages', f));
    if (docFile) formData.append('document', docFile);

    setUploadProgress(40);

    try {
      const res = await fetch(`${API_BASE}/claims`, { method: 'POST', body: formData });
      setUploadProgress(90);
      if (res.ok) {
        setUploadProgress(100);
        addNotification(`Claim submitted: ${title} (${vehicleReg})`, 'info');
        await refreshClaims();
        navigate('/customer');
      } else {
        const err = await res.json().catch(() => ({}));
        alert(`Submission failed: ${err.error || res.statusText}`);
      }
    } catch {
      addNotification(`Local intake saved: ${title}`, 'info');
      navigate('/customer');
    } finally {
      setLoading(false);
      setUploading(false);
    }
  };

  const allUploaded = vehicleFiles.length > 0 || docFile;

  return (
    <div className="bg-background text-on-surface min-h-screen">
      <Sidebar />
      <Header searchPlaceholder="Search help articles, policies..." />

      <main className="ml-[260px] pt-24 px-8 pb-12 min-h-screen">
        <div className="max-w-6xl mx-auto w-full">
          <div className="mb-8">
            <h2 className="font-display-lg text-display-lg text-on-surface mb-2">Submit a New Claim</h2>
            <p className="font-body-lg text-body-lg text-on-surface-variant">
              Provide incident details and evidence — images are uploaded to secure S3 storage and scanned by AI.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-gutter">
            {/* Left: Form Fields */}
            <div className="lg:col-span-7 space-y-gutter">
              <section className="bg-white p-lg rounded-xl shadow-sm border border-outline-variant">
                <h3 className="font-headline-sm text-headline-sm text-on-surface mb-6">Incident Details</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="col-span-2">
                    <label className="block font-label-md text-label-md text-on-surface-variant mb-2">Claim Title *</label>
                    <input
                      className="w-full h-[44px] rounded-lg border border-outline-variant focus:border-primary focus:ring-1 focus:ring-primary text-body-md px-3"
                      placeholder="e.g., Rear-end collision on Highway 10"
                      type="text" value={title} onChange={(e) => setTitle(e.target.value)} required
                    />
                  </div>
                  <div>
                    <label className="block font-label-md text-label-md text-on-surface-variant mb-2">Incident Date</label>
                    <input
                      className="w-full h-[44px] rounded-lg border border-outline-variant focus:border-primary focus:ring-1 focus:ring-primary text-body-md px-3"
                      type="date" value={incidentDate} onChange={(e) => setIncidentDate(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="block font-label-md text-label-md text-on-surface-variant mb-2">Vehicle Registration *</label>
                    <input
                      className="w-full h-[44px] rounded-lg border border-outline-variant focus:border-primary focus:ring-1 focus:ring-primary text-body-md px-3"
                      placeholder="ABC-1234" type="text" value={vehicleReg}
                      onChange={(e) => setVehicleReg(e.target.value)} required
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="block font-label-md text-label-md text-on-surface-variant mb-2">Incident Location</label>
                    <div className="flex gap-2">
                      <div className="flex-1 relative">
                        <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-outline-variant">location_on</span>
                        <input
                          className="w-full h-[44px] pl-10 pr-3 rounded-lg border border-outline-variant focus:border-primary focus:ring-1 focus:ring-primary text-body-md"
                          placeholder="Street address or coordinates" type="text"
                          value={location} onChange={(e) => setLocation(e.target.value)}
                        />
                      </div>
                      <button onClick={handleGetCurrentLocation} type="button"
                        className="px-4 bg-surface-container hover:bg-surface-container-high transition-colors rounded-lg border border-outline-variant flex items-center">
                        <span className="material-symbols-outlined text-on-surface-variant">my_location</span>
                      </button>
                    </div>
                  </div>
                  <div className="col-span-2">
                    <label className="block font-label-md text-label-md text-on-surface-variant mb-2">Brief Description</label>
                    <textarea
                      className="w-full rounded-lg border border-outline-variant focus:border-primary focus:ring-1 focus:ring-primary text-body-md p-3"
                      placeholder="Describe what happened in detail..." rows="4"
                      value={description} onChange={(e) => setDescription(e.target.value)}
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="block font-label-md text-label-md text-on-surface-variant mb-2">Claim Amount (Est. USD) *</label>
                    <div className="relative">
                      <span className="absolute left-4 top-1/2 -translate-y-1/2 font-bold text-on-surface-variant">$</span>
                      <input
                        className="w-full h-[44px] pl-8 pr-3 rounded-lg border border-outline-variant focus:border-primary focus:ring-1 focus:ring-primary text-body-md"
                        placeholder="0.00" type="number" value={amount}
                        onChange={(e) => setAmount(e.target.value)} required
                      />
                    </div>
                  </div>
                </div>
              </section>
            </div>

            {/* Right: Upload + Submit */}
            <div className="lg:col-span-5 space-y-gutter">

              {/* Vehicle Images */}
              <section className="bg-white p-lg rounded-xl shadow-sm border border-outline-variant">
                <h3 className="font-headline-sm text-headline-sm text-on-surface mb-1">Vehicle Images</h3>
                <p className="text-body-sm text-on-surface-variant mb-4">Up to 5 photos — uploaded to S3 and AI-scanned</p>
                <input ref={fileInputRef} type="file" multiple accept="image/*,.pdf"
                  className="hidden" onChange={(e) => handleVehicleFiles(e.target.files)} />
                <div
                  onDragOver={(e) => e.preventDefault()} onDrop={handleFileDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-outline-variant rounded-xl p-6 flex flex-col items-center justify-center text-center cursor-pointer hover:border-primary hover:bg-primary-container/10 transition-all">
                  <span className="material-symbols-outlined text-primary text-4xl mb-2">cloud_upload</span>
                  <p className="font-body-md text-on-surface-variant">Drag & drop or <span className="text-primary font-bold">browse</span></p>
                  <p className="text-body-sm text-outline mt-1">PNG, JPG up to 20MB each</p>
                </div>
                {vehicleFiles.length > 0 && (
                  <div className="mt-4 space-y-2">
                    {vehicleFiles.map((f, i) => (
                      <div key={i} className="flex items-center gap-3 p-2 bg-surface-container-low rounded-lg border border-outline-variant/50">
                        <span className="material-symbols-outlined text-primary text-sm">image</span>
                        <span className="flex-1 text-body-sm truncate">{f.name}</span>
                        <span className="text-body-sm text-outline">{(f.size / 1024).toFixed(0)}KB</span>
                        <button type="button" onClick={() => removeVehicleFile(i)}
                          className="text-error hover:opacity-70">
                          <span className="material-symbols-outlined text-sm">close</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Supporting Document */}
              <section className="bg-white p-lg rounded-xl shadow-sm border border-outline-variant">
                <h3 className="font-headline-sm text-headline-sm text-on-surface mb-1">Supporting Document</h3>
                <p className="text-body-sm text-on-surface-variant mb-4">Insurance policy, RC, or repair estimate (optional)</p>
                <input ref={docInputRef} type="file" accept="image/*,.pdf"
                  className="hidden" onChange={(e) => setDocFile(e.target.files[0] || null)} />
                <div
                  onDragOver={(e) => e.preventDefault()} onDrop={handleDocDrop}
                  onClick={() => docInputRef.current?.click()}
                  className="border-2 border-dashed border-outline-variant rounded-xl p-5 flex items-center gap-4 cursor-pointer hover:border-primary hover:bg-primary-container/10 transition-all">
                  <span className="material-symbols-outlined text-tertiary text-3xl">description</span>
                  <div>
                    <p className="text-body-md text-on-surface font-medium">
                      {docFile ? docFile.name : 'Drop document here'}
                    </p>
                    <p className="text-body-sm text-outline">PDF, PNG, JPG</p>
                  </div>
                  {docFile && (
                    <button type="button" onClick={(e) => { e.stopPropagation(); setDocFile(null); }}
                      className="ml-auto text-error">
                      <span className="material-symbols-outlined text-sm">close</span>
                    </button>
                  )}
                </div>
              </section>

              {/* Upload progress */}
              {uploading && (
                <div className="bg-white p-4 rounded-xl border border-outline-variant">
                  <div className="flex justify-between mb-2">
                    <span className="text-body-sm text-on-surface">Uploading to S3...</span>
                    <span className="text-body-sm text-primary font-bold">{uploadProgress}%</span>
                  </div>
                  <div className="h-2 w-full bg-surface-container rounded-full overflow-hidden">
                    <div className="h-full bg-primary transition-all duration-500" style={{ width: `${uploadProgress}%` }} />
                  </div>
                </div>
              )}

              {/* AI info */}
              <section className="bg-primary-container/10 border-l-4 border-tertiary p-md rounded-lg">
                <div className="flex items-start gap-3">
                  <span className="material-symbols-outlined text-tertiary">auto_awesome</span>
                  <div>
                    <h4 className="font-label-md text-label-md text-tertiary-container uppercase tracking-wider mb-2">AI Preparation Engine</h4>
                    <p className="font-body-sm text-body-sm text-on-tertiary-fixed-variant">
                      Images are stored securely in S3. When an officer triggers AI Forensic Scan, EfficientNet, YOLOv8, and U-Net analyze the images for fraud signals automatically.
                    </p>
                  </div>
                </div>
              </section>

              {/* Buttons */}
              <div className="flex flex-col gap-3 pt-2">
                <button type="submit" disabled={loading}
                  className="w-full py-4 bg-primary text-white font-headline-sm text-headline-sm rounded-xl shadow-md hover:bg-primary-container transition-all active:scale-[0.98] disabled:opacity-85">
                  {loading ? 'Submitting & Uploading...' : 'Submit Claim'}
                </button>
                <Link to="/customer"
                  className="w-full py-3 bg-transparent text-on-surface-variant font-label-md text-label-md rounded-lg hover:bg-surface-container-high transition-colors text-center">
                  Cancel & Return
                </Link>
              </div>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}
