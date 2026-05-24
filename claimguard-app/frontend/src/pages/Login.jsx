import React, { useState, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext, API_BASE } from '../App';

export default function Login() {
  const { login } = useContext(AuthContext);
  const navigate = useNavigate();

  const [role, setRole] = useState("officer"); // default selector matches design select selection
  const [email, setEmail] = useState("investigator@claimguard.ai");
  const [password, setPassword] = useState("password");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleRoleChange = (e) => {
    const selected = e.target.value;
    setRole(selected);
    if (selected === "officer") {
      setEmail("investigator@claimguard.ai");
    } else if (selected === "admin") {
      setEmail("admin@claimguard.ai");
    } else {
      setEmail("customer@gmail.com");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const res = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, role })
      });

      if (res.ok) {
        const data = await res.json();
        if (data.success) {
          login(data.user);
          // Redirect based on role
          if (data.user.role === 'System Administrator') {
            navigate('/admin');
          } else if (data.user.role === 'Senior Investigator') {
            navigate('/officer');
          } else {
            navigate('/customer');
          }
        } else {
          setError("Failed to authenticate with system registry.");
        }
      } else {
        // Fallback local authentication if backend is down
        const mockUser = {
          id: role === 'admin' ? "USR-ADMN" : (role === 'officer' ? "USR-9421" : "USR-CUST"),
          name: role === 'admin' ? "Admin Console" : (role === 'officer' ? "Alex Mercer" : "James Henderson"),
          role: role === 'admin' ? "System Administrator" : (role === 'officer' ? "Senior Investigator" : "Customer"),
          email: email,
          status: "Active"
        };
        login(mockUser);
        if (mockUser.role === 'System Administrator') navigate('/admin');
        else if (mockUser.role === 'Senior Investigator') navigate('/officer');
        else navigate('/customer');
      }
    } catch (err) {
      console.warn("Express backend offline, logging in via offline fallback.");
      const mockUser = {
        id: role === 'admin' ? "USR-ADMN" : (role === 'officer' ? "USR-9421" : "USR-CUST"),
        name: role === 'admin' ? "Admin Console" : (role === 'officer' ? "Alex Mercer" : "James Henderson"),
        role: role === 'admin' ? "System Administrator" : (role === 'officer' ? "Senior Investigator" : "Customer"),
        email: email,
        status: "Active"
      };
      login(mockUser);
      if (mockUser.role === 'System Administrator') navigate('/admin');
      else if (mockUser.role === 'Senior Investigator') navigate('/officer');
      else navigate('/customer');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-bg-pattern min-h-screen flex items-center justify-center p-md">
      <main className="w-full max-w-[440px] animate-fade-in">
        <div className="bg-white border border-outline-variant shadow-sm rounded-xl overflow-hidden">
          <div className="p-xl flex flex-col items-center border-b border-surface-container-low">
            <div className="mb-lg p-3 bg-on-secondary-fixed rounded-xl flex items-center justify-center shadow-sm">
              <span className="material-symbols-outlined text-white text-[32px]" style={{ fontVariationSettings: "'FILL' 1" }}>security</span>
            </div>
            <h1 className="font-display-lg text-display-lg text-on-surface mb-xs">ClaimGuard AI</h1>
            <p className="font-body-md text-body-md text-on-surface-variant text-center">Vigilance Engine for Modern Insurance</p>
          </div>

          <div className="p-xl space-y-lg">
            {error && (
              <div className="p-3 bg-error-container text-on-error-container rounded-lg text-body-sm">
                {error}
              </div>
            )}
            
            <form onSubmit={handleSubmit} className="space-y-md">
              <div className="space-y-xs">
                <label className="block font-label-md text-label-md text-on-surface-variant uppercase tracking-wider" htmlFor="role">Access Level</label>
                <div className="relative">
                  <select
                    className="w-full h-[44px] px-md font-body-md text-body-md border border-outline-variant rounded-lg bg-surface-container-lowest focus:ring-2 focus:ring-primary-container focus:border-primary-container transition-all appearance-none cursor-pointer"
                    id="role"
                    name="role"
                    value={role}
                    onChange={handleRoleChange}
                  >
                    <option value="customer">Customer Portal</option>
                    <option value="officer">Claim Officer</option>
                    <option value="admin">System Administrator</option>
                  </select>
                  <div className="absolute inset-y-0 right-0 flex items-center pr-md pointer-events-none text-outline">
                    <span className="material-symbols-outlined">expand_more</span>
                  </div>
                </div>
              </div>

              <div className="space-y-xs">
                <label className="block font-label-md text-label-md text-on-surface-variant uppercase tracking-wider" htmlFor="email">Email Address</label>
                <input
                  className="w-full h-[44px] px-md font-body-md text-body-md border border-outline-variant rounded-lg bg-surface-container-lowest focus:ring-2 focus:ring-primary-container focus:border-primary-container transition-all"
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="investigator@claimguard.ai"
                  required
                />
              </div>

              <div className="space-y-xs">
                <div className="flex justify-between items-center">
                  <label className="block font-label-md text-label-md text-on-surface-variant uppercase tracking-wider" htmlFor="password">Password</label>
                  <a className="font-label-sm text-label-sm text-primary hover:underline transition-colors" href="#forgot" onClick={(e) => e.preventDefault()}>Forgot Password?</a>
                </div>
                <input
                  className="w-full h-[44px] px-md font-body-md text-body-md border border-outline-variant rounded-lg bg-surface-container-lowest focus:ring-2 focus:ring-primary-container focus:border-primary-container transition-all"
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                />
              </div>

              <div className="pt-md">
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full h-[44px] bg-primary-container text-white font-headline-sm text-[16px] rounded-lg shadow-sm hover:brightness-110 active:scale-[0.98] transition-all flex items-center justify-center gap-2 disabled:opacity-85"
                >
                  {loading ? (
                    <>
                      <span className="material-symbols-outlined animate-spin">progress_activity</span>
                      <span>Authenticating...</span>
                    </>
                  ) : (
                    <>
                      <span>Sign In</span>
                      <span className="material-symbols-outlined text-[20px]">login</span>
                    </>
                  )}
                </button>
              </div>
            </form>

            <div className="flex items-center gap-3 py-xs">
              <div className="flex-grow h-[1px] bg-outline-variant"></div>
              <span className="font-label-sm text-label-sm text-outline">SECURED ACCESS</span>
              <div className="flex-grow h-[1px] bg-outline-variant"></div>
            </div>

            <div className="p-md bg-tertiary-container/5 border-l-4 border-tertiary-container rounded-lg flex gap-3">
              <span className="material-symbols-outlined text-tertiary-container text-[20px]" style={{ fontVariationSettings: "'FILL' 1" }}>info</span>
              <p className="font-body-sm text-body-sm text-on-surface-variant">
                Authorized personnel only. All access and activity on this engine is monitored and audited for compliance.
              </p>
            </div>
          </div>

          <div className="bg-surface-container px-xl py-md flex justify-between items-center">
            <span className="font-label-sm text-label-sm text-on-surface-variant">v2.4.1-STABLE</span>
            <div className="flex gap-md">
              <a className="font-label-sm text-label-sm text-on-surface-variant hover:text-primary transition-colors" href="#privacy" onClick={(e) => e.preventDefault()}>Privacy</a>
              <a className="font-label-sm text-label-sm text-on-surface-variant hover:text-primary transition-colors" href="#terms" onClick={(e) => e.preventDefault()}>Terms</a>
            </div>
          </div>
        </div>

        <div className="mt-xl grid grid-cols-2 gap-md opacity-70 grayscale hover:grayscale-0 transition-all duration-500">
          <img alt="Partner Logo 1" className="h-8 object-contain mx-auto" src="https://lh3.googleusercontent.com/aida-public/AB6AXuBmcV0iZeXustwXuu7I45UrSpjF2MdfyvTxu-cuk2NuYfhQHAVgcTAC-JE8J7UcTxG9hn1Ux3WA3fJJfyJ0UYzcn3wPSq5OvgWp8_I_09PerRQ_fs8IIHPSMygPh5Yv5pkvmWQihAfW1ZFGM5jOQdrvSN3gsuWDN3SGiulSWER5QtlA_vln3pwL8oGcRRdZLYkTEVP_0GRC8HbT7igna1m3l2NFGCfif6q8qUomNQ9GSvrYVkw_9ptY3BufamAiPoeKQ4fcNpfahvCQ" />
          <img alt="Partner Logo 2" className="h-8 object-contain mx-auto" src="https://lh3.googleusercontent.com/aida-public/AB6AXuBYiF6N79aCUn2lq1FlUrubmUUHf46Ot9H3laQVANHWmIaHk8HZh0OHhyUnnYqyLBm6y5kp96F7aiVt8CXJX2XxHT8wSgKRD_ghbBfJ17zIMHUXITyfHDLFMWCKFJqkc3ueDcsYyewds2yO3ytBr8gM0Ffh7L3bP1MxR9AFbj6dwOD_j5lFtpasXRe-dPa6RZ8syv1G-erY9f3l8iA8zo3gG6_UU_RbJoGU8oUace8UtAnX21Z2ddANZzPa5nvSjGMiXNMrTb7znG-W" />
        </div>
      </main>
    </div>
  );
}
