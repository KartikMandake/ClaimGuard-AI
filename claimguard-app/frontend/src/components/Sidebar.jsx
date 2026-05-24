import React, { useContext } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { AuthContext } from '../App';

export default function Sidebar() {
  const { user, logout } = useContext(AuthContext);
  const location = useLocation();
  const navigate = useNavigate();

  if (!user) return null;

  const currentPath = location.pathname;

  const handleLogout = (e) => {
    e.preventDefault();
    logout();
    navigate('/login');
  };

  // Define Nav links per Role
  const getNavLinks = () => {
    if (user.role === 'System Administrator') {
      return [
        { label: "Dashboard", icon: "dashboard", path: "/admin" },
        { label: "Audit Logs", icon: "assessment", path: "/officer/audit" },
        { label: "Intelligence", icon: "hub", path: "/officer/intelligence" }
      ];
    }

    if (user.role === 'Senior Investigator') {
      return [
        { label: "Dashboard", icon: "dashboard", path: "/officer" },
        { label: "Intelligence", icon: "hub", path: "/officer/intelligence" },
        { label: "Risk Reports", icon: "assessment", path: "/officer/audit" }
      ];
    }

    // Customer links
    return [
      { label: "My Claims", icon: "dashboard", path: "/customer" },
      { label: "New Claim", icon: "description", path: "/customer/submit" }
    ];
  };

  const navLinks = getNavLinks();

  return (
    <aside className="fixed left-0 top-0 h-full w-[260px] bg-secondary-fixed-dim dark:bg-on-secondary-fixed shadow-sm flex flex-col z-50">
      <div className="px-6 py-8">
        <h1 className="text-headline-sm font-headline-sm font-bold text-white mb-1">ClaimGuard AI</h1>
        <p className="text-label-sm font-label-sm text-primary-fixed uppercase tracking-widest opacity-80">Vigilance Engine</p>
      </div>

      <nav className="flex-1 px-2 space-y-1">
        {navLinks.map((link) => {
          const isActive = currentPath === link.path;
          return (
            <Link
              key={link.path}
              to={link.path}
              className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200 group ${
                isActive
                  ? "text-white border-l-4 border-primary-fixed bg-on-secondary-fixed-variant"
                  : "text-outline-variant hover:text-white hover:bg-on-secondary-fixed-variant"
              }`}
            >
              <span className="material-symbols-outlined">{link.icon}</span>
              <span className="font-body-md text-body-md">{link.label}</span>
            </Link>
          );
        })}
      </nav>

      {user.role === 'Customer' && (
        <div className="p-4 bg-on-secondary-fixed-variant/30 mt-auto">
          <Link
            to="/customer/submit"
            className="w-full bg-primary py-3 rounded-lg text-white font-label-md flex items-center justify-center gap-2 hover:bg-primary-container transition-colors"
          >
            <span className="material-symbols-outlined text-[20px]">add</span>
            New Claim Intake
          </Link>
        </div>
      )}

      {user.role === 'Senior Investigator' && (
        <div className="px-4 py-6 mt-auto">
          <Link
            to="/officer/intelligence"
            className="w-full flex items-center justify-center gap-2 bg-primary py-3 rounded-lg text-white font-label-md hover:bg-primary-container transition-all active:scale-95"
          >
            <span className="material-symbols-outlined text-[18px]">add</span>
            New Investigation
          </Link>
        </div>
      )}

      <div className={`p-4 border-t border-on-secondary-fixed-variant ${user.role === 'System Administrator' ? 'mt-auto' : ''}`}>
        <a
          href="#help"
          className="flex items-center gap-3 px-4 py-3 text-outline-variant hover:text-white transition-colors"
          onClick={(e) => e.preventDefault()}
        >
          <span className="material-symbols-outlined">help</span>
          <span className="font-body-md text-body-md">Support</span>
        </a>
        <a
          href="#logout"
          onClick={handleLogout}
          className="flex items-center gap-3 px-4 py-3 text-outline-variant hover:text-white transition-colors"
        >
          <span className="material-symbols-outlined">logout</span>
          <span className="font-body-md text-body-md">Logout</span>
        </a>
      </div>
    </aside>
  );
}
