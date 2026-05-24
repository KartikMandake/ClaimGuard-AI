import React, { useState, useEffect, createContext, useContext } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useNavigate } from 'react-router-dom';

// Import Pages
import Login from './pages/Login';
import CustomerPortal from './pages/CustomerPortal';
import SubmitClaim from './pages/SubmitClaim';
import OfficerDashboard from './pages/OfficerDashboard';
import DocumentVerification from './pages/DocumentVerification';
import FraudAnalysis from './pages/FraudAnalysis';
import PrecisionIntelligence from './pages/PrecisionIntelligence';
import AuditLog from './pages/AuditLog';
import AdminDashboard from './pages/AdminDashboard';

// Define Contexts
export const AuthContext = createContext(null);
export const ClaimsContext = createContext(null);

export const API_BASE = 'http://localhost:5000/api';

// Fallback Seeds (if API server is down or during loading)
const fallbackClaims = [
  {
    id: "CLM-82910",
    customerName: "Sarah Jenkins",
    date: "2026-05-20",
    vehicleReg: "AX72 KPL",
    amount: 12450.00,
    status: "Under Review",
    fraudScore: 88,
    riskLevel: "High",
    assignedTo: "Alex Mercer",
    title: "Rear-end collision on Highway 10",
    description: "Vehicle was hit from behind by another driver while waiting at a red traffic light on highway intersection. Severe trunk and bumper damage.",
    location: "Highway 10 Intersection, NY",
    evidence: ["dashcam_footage_01.jpg", "damage_rear_bumper.jpg"],
    verificationChecklist: {
      authenticityScan: "PASSED",
      fontConsistency: "PASSED",
      signaturePresence: "PASSED",
      tamperingIndicators: "FLAGGED",
      dateValidityCheck: "PASSED"
    },
    aiNotes: "Document forensic analysis indicates high structural integrity. Discrepancy surrounding 'Total Insured Value' was flagged."
  }
];

export default function App() {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('claimguard_user');
    return saved ? JSON.parse(saved) : null;
  });

  const [claims, setClaims] = useState([]);
  const [notifications, setNotifications] = useState([
    { id: 1, text: "High-risk claim CLM-82910 flagged", type: "alert", read: false },
    { id: 2, text: "Auto-approved CLM-82894 (12% Risk)", type: "info", read: false }
  ]);

  // Sync user with localStorage
  useEffect(() => {
    if (user) {
      localStorage.setItem('claimguard_user', JSON.stringify(user));
    } else {
      localStorage.removeItem('claimguard_user');
    }
  }, [user]);

  // Fetch claims from backend
  const fetchClaims = async () => {
    try {
      const res = await fetch(`${API_BASE}/claims`);
      if (res.ok) {
        const data = await res.ok ? await res.json() : fallbackClaims;
        setClaims(data);
      } else {
        setClaims(fallbackClaims);
      }
    } catch (e) {
      console.warn("Backend not active, seeding state with fallback mockup database.");
      setClaims(fallbackClaims);
    }
  };

  useEffect(() => {
    fetchClaims();
    // Poll updates every 6 seconds to show dynamic reactivity
    const interval = setInterval(fetchClaims, 6000);
    return () => clearInterval(interval);
  }, []);

  const login = (userData) => {
    setUser(userData);
  };

  const logout = () => {
    setUser(null);
  };

  const addNotification = (text, type = "info") => {
    setNotifications(prev => [
      { id: Date.now(), text, type, read: false },
      ...prev
    ]);
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, notifications, setNotifications, addNotification }}>
      <ClaimsContext.Provider value={{ claims, setClaims, refreshClaims: fetchClaims }}>
        <Router>
          <Routes>
            {/* Auth login */}
            <Route path="/" element={<Navigate to={user ? getRoleHome(user.role) : "/login"} replace />} />
            <Route path="/login" element={user ? <Navigate to={getRoleHome(user.role)} replace /> : <Login />} />

            {/* Role-based Protected Routes */}
            <Route path="/customer" element={<ProtectedRoute allowedRoles={['Customer']}><CustomerPortal /></ProtectedRoute>} />
            <Route path="/customer/submit" element={<ProtectedRoute allowedRoles={['Customer']}><SubmitClaim /></ProtectedRoute>} />

            <Route path="/officer" element={<ProtectedRoute allowedRoles={['Senior Investigator']}><OfficerDashboard /></ProtectedRoute>} />
            <Route path="/officer/verify/:claimId" element={<ProtectedRoute allowedRoles={['Senior Investigator']}><DocumentVerification /></ProtectedRoute>} />
            <Route path="/officer/fraud/:claimId" element={<ProtectedRoute allowedRoles={['Senior Investigator']}><FraudAnalysis /></ProtectedRoute>} />
            <Route path="/officer/intelligence" element={<ProtectedRoute allowedRoles={['Senior Investigator']}><PrecisionIntelligence /></ProtectedRoute>} />
            <Route path="/officer/audit" element={<ProtectedRoute allowedRoles={['Senior Investigator']}><AuditLog /></ProtectedRoute>} />

            <Route path="/admin" element={<ProtectedRoute allowedRoles={['System Administrator']}><AdminDashboard /></ProtectedRoute>} />

            {/* Wildcard Fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Router>
      </ClaimsContext.Provider>
    </AuthContext.Provider>
  );
}

// Protected Route Guard
function ProtectedRoute({ children, allowedRoles }) {
  const { user } = useContext(AuthContext);

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/" replace />;
  }

  return children;
}

// Router Roles Helper
function getRoleHome(role) {
  if (role === 'System Administrator') return '/admin';
  if (role === 'Senior Investigator') return '/officer';
  return '/customer';
}
