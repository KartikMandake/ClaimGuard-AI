import React, { useContext, useState } from 'react';
import { AuthContext } from '../App';

export default function Header({ searchPlaceholder = "Search claims, policy IDs or customers..." }) {
  const { user, notifications, setNotifications } = useContext(AuthContext);
  const [showNotifications, setShowNotifications] = useState(false);

  if (!user) return null;

  const unreadCount = notifications.filter(n => !n.read).length;

  const toggleNotifications = () => {
    setShowNotifications(!showNotifications);
  };

  const markAllRead = () => {
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
  };

  const clearNotifications = () => {
    setNotifications([]);
  };

  return (
    <header className="flex justify-between items-center h-16 px-8 ml-[260px] w-[calc(100%-260px)] bg-surface border-b border-outline-variant fixed top-0 z-20 shadow-sm">
      {/* Search area */}
      <div className="flex items-center gap-4 flex-1 max-w-xl">
        <div className="relative w-full">
          <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-outline">search</span>
          <input
            className="w-full h-10 pl-10 pr-4 bg-surface-container-low border border-outline-variant rounded-full text-body-md focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
            placeholder={searchPlaceholder}
            type="text"
          />
        </div>
      </div>

      {/* Profile and Settings icons */}
      <div className="flex items-center gap-6">
        {/* Status indicator for non-customers */}
        {user.role !== 'Customer' && (
          <div className="flex items-center gap-2 px-3 py-1 bg-surface-container rounded-full">
            <span className="w-2 h-2 bg-tertiary rounded-full animate-pulse"></span>
            <span className="text-label-md text-on-surface-variant uppercase tracking-tighter">System Live</span>
          </div>
        )}

        <div className="flex gap-3 relative">
          {/* Notifications button */}
          <button
            onClick={toggleNotifications}
            className="w-10 h-10 flex items-center justify-center text-on-surface-variant hover:text-primary transition-colors active:scale-95 relative"
          >
            <span className="material-symbols-outlined">notifications</span>
            {unreadCount > 0 && (
              <span className="absolute top-2 right-2 w-2.5 h-2.5 bg-error rounded-full border border-surface"></span>
            )}
          </button>

          {/* Notifications Dropdown Panel */}
          {showNotifications && (
            <div className="absolute right-0 top-12 w-80 bg-white border border-outline-variant shadow-xl rounded-xl overflow-hidden z-50 animate-fade-in">
              <div className="p-4 border-b border-outline-variant bg-surface-container-low flex justify-between items-center">
                <span className="font-bold font-headline-sm text-sm">System Alerts ({unreadCount})</span>
                <div className="flex gap-2">
                  <button
                    onClick={markAllRead}
                    className="text-primary hover:underline text-xs"
                  >
                    Read All
                  </button>
                  <span className="text-outline-variant">|</span>
                  <button
                    onClick={clearNotifications}
                    className="text-error hover:underline text-xs"
                  >
                    Clear
                  </button>
                </div>
              </div>
              <div className="max-h-64 overflow-y-auto divide-y divide-outline-variant">
                {notifications.length === 0 ? (
                  <p className="p-4 text-center text-on-surface-variant text-body-sm">No new system alerts.</p>
                ) : (
                  notifications.map(item => (
                    <div
                      key={item.id}
                      className={`p-3 text-body-sm transition-colors hover:bg-surface-container ${
                        !item.read ? 'bg-primary-container/5 font-medium' : ''
                      }`}
                    >
                      <div className="flex justify-between items-start gap-2">
                        <p className={!item.read ? 'text-on-surface' : 'text-on-surface-variant'}>
                          {item.text}
                        </p>
                        {!item.read && (
                          <span className="w-1.5 h-1.5 bg-primary rounded-full mt-1 shrink-0"></span>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          <button className="w-10 h-10 flex items-center justify-center text-on-surface-variant hover:text-primary transition-colors active:scale-95">
            <span className="material-symbols-outlined">settings</span>
          </button>
        </div>

        <div className="h-8 w-px bg-outline-variant"></div>

        {/* User Card */}
        <div className="flex items-center gap-3">
          <div className="text-right hidden sm:block">
            <p className="font-label-md text-on-surface">{user.name}</p>
            <p className="text-[10px] text-outline uppercase font-bold tracking-widest leading-none">
              {user.role === 'System Administrator' ? 'ROOT ACCESS' : user.role}
            </p>
          </div>
          <div className="w-10 h-10 rounded-full border border-outline-variant overflow-hidden bg-primary/10 flex items-center justify-center text-primary font-bold text-sm">
            {user.name.split(' ').map(n => n[0]).join('')}
          </div>
        </div>
      </div>
    </header>
  );
}
