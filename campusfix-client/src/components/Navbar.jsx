import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";

export default function Navbar() {
  const { user, isDemoMode, logout } = useAuth();
  const { pathname } = useLocation();
  const [notifications, setNotifications] = useState([]);
  const [showNotifs, setShowNotifs] = useState(false);

  useEffect(() => {
    if (!user || isDemoMode) return;
    let active = true;
    api
      .get("/notifications")
      .then((res) => {
        if (active) setNotifications(res.data?.notifications || []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user, isDemoMode]);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const markRead = async (id) => {
    try {
      await api.patch(`/notifications/${id}/read`);
      setNotifications((prev) => prev.map((n) => (n._id === id ? { ...n, isRead: true } : n)));
    } catch {
      // ignore transient notification errors
    }
  };

  const markAllRead = async () => {
    try {
      await api.patch("/notifications/read-all");
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch {
      // ignore transient notification errors
    }
  };

  const navLink = (to, label) => {
    const active = pathname === to;
    return (
      <Link
        to={to}
        className={`px-3 py-1.5 rounded-lg text-sm font-medium transition ${
          active ? "bg-indigo-50 text-indigo-700" : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
        }`}
      >
        {label}
      </Link>
    );
  };

  const isStaffOrAdmin = user?.role === "admin" || user?.role === "staff";

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-6">
          <Link to={isStaffOrAdmin ? "/admin" : "/dashboard"} className="flex items-center gap-2.5">
            <span className="h-9 w-9 rounded-xl bg-indigo-600 text-white grid place-items-center font-bold text-lg shadow-sm">
              C
            </span>
            <div className="leading-tight">
              <span className="font-bold text-slate-900 text-base block">CampusFix</span>
              <span className="text-[11px] text-slate-500 hidden sm:block">Campus Maintenance Portal</span>
            </div>
          </Link>

          <nav className="hidden sm:flex items-center gap-1">
            {isStaffOrAdmin ? (
              navLink("/admin", "Complaint Queue")
            ) : (
              <>
                {navLink("/dashboard", "My Complaints")}
                {navLink("/complaints/new", "Report Issue")}
              </>
            )}
          </nav>
        </div>

        <div className="flex items-center gap-3 relative">
          {isDemoMode && (
            <span className="hidden md:inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-violet-50 text-violet-700 border border-violet-200">
              Frontend Demo Mode
            </span>
          )}

          {!isDemoMode && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowNotifs((v) => !v)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") setShowNotifs(false);
                }}
                aria-expanded={showNotifs}
                className="relative px-2.5 py-1.5 rounded-lg text-sm text-slate-600 hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition cursor-pointer"
                aria-label="Notifications"
              >
                🔔
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 bg-rose-600 text-white text-[10px] font-bold rounded-full h-4 min-w-4 px-1 grid place-items-center">
                    {unreadCount}
                  </span>
                )}
              </button>

              {showNotifs && (
                <div className="absolute right-0 mt-2 w-80 bg-white rounded-xl shadow-lg border border-slate-200 p-3 z-40">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                    <span className="text-xs font-semibold text-slate-700">Notifications</span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllRead}
                        className="text-xs text-indigo-600 hover:underline cursor-pointer"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 mt-1">
                    {notifications.length === 0 ? (
                      <p className="text-xs text-slate-500 py-4 text-center">No notifications yet.</p>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n._id}
                          type="button"
                          onClick={() => !n.isRead && markRead(n._id)}
                          className={`w-full text-left py-2.5 px-2 rounded-lg text-xs transition cursor-pointer ${
                            n.isRead ? "text-slate-500" : "bg-indigo-50/50 text-slate-800 font-medium"
                          }`}
                        >
                          <p>{n.message}</p>
                          <span className="text-[10px] text-slate-400">
                            {new Date(n.createdAt).toLocaleString()}
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="text-right hidden sm:block">
            <p className="text-sm font-medium text-slate-800 leading-none">{user?.name}</p>
            <p className="text-xs text-slate-500 mt-1 capitalize">
              {user?.department ? `${user.department} · ` : ""}
              {user?.role || "student"}
            </p>
          </div>

          {!isStaffOrAdmin && (
            <Link
              to="/complaints/new"
              className="sm:hidden bg-indigo-600 text-white text-xs font-medium px-3 py-2 rounded-lg"
            >
              + Report
            </Link>
          )}

          <button
            type="button"
            onClick={logout}
            className="text-sm font-medium text-slate-600 hover:text-rose-600 px-3 py-1.5 rounded-lg hover:bg-rose-50 transition cursor-pointer"
          >
            Logout
          </button>
        </div>
      </div>
    </header>
  );
}
