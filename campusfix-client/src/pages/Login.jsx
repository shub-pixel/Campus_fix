import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Login() {
  const { login, demoLogin, demoEnabled } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const loggedInUser = await login(form.email, form.password);
      navigate(loggedInUser?.role === "admin" || loggedInUser?.role === "staff" ? "/admin" : "/dashboard");
    } catch (err) {
      setError(err.response?.data?.message || err.message || "Login failed");
    } finally {
      setLoading(false);
    }
  };

  const handleDemo = (role) => {
    const loggedInUser = demoLogin(role);
    if (loggedInUser) {
      navigate(role === "admin" ? "/admin" : "/dashboard");
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-100 via-indigo-50/40 to-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-4xl grid md:grid-cols-2 bg-white rounded-2xl shadow-xl border border-slate-200/80 overflow-hidden">
        <div className="hidden md:flex flex-col justify-between bg-indigo-600 text-white p-8">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="h-9 w-9 rounded-xl bg-white/15 grid place-items-center font-bold text-lg">C</span>
              <span className="font-bold text-xl">CampusFix</span>
            </div>
            <h2 className="text-2xl font-bold mt-8 leading-snug">
              Report campus issues in seconds. Track every fix in real time.
            </h2>
            <p className="text-indigo-100 text-sm mt-3 leading-relaxed">
              From broken lab Wi-Fi and electrical faults to hostel plumbing — log issues with photos and follow resolution progress from one dashboard.
            </p>
          </div>
          <div className="space-y-2 text-xs text-indigo-100 border-t border-white/20 pt-4">
            <p>• Instant status tracking: Pending → In Progress → Resolved</p>
            <p>• Photo attachments &amp; priority tagging</p>
            <p>• Role-based student, staff, and admin workflows</p>
          </div>
        </div>

        <div className="p-8 sm:p-10">
          <div className="md:hidden flex items-center gap-2 mb-6">
            <span className="h-8 w-8 rounded-lg bg-indigo-600 text-white grid place-items-center font-bold">C</span>
            <span className="font-bold text-lg text-slate-900">CampusFix</span>
          </div>

          <h1 className="text-2xl font-bold text-slate-900">Welcome back</h1>
          <p className="text-sm text-slate-500 mt-1">Sign in with your college email to continue</p>

          {error && (
            <div className="mt-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="login-email" className="block text-sm font-medium text-slate-700 mb-1">College Email</label>
              <input
                id="login-email"
                type="email"
                required
                placeholder="you@college.edu"
                className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>

            <div>
              <label htmlFor="login-password" className="block text-sm font-medium text-slate-700 mb-1">Password</label>
              <input
                id="login-password"
                type="password"
                required
                minLength={8}
                placeholder="At least 8 characters"
                className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
              />
            </div>

            <button
              disabled={loading}
              className="w-full bg-indigo-600 text-white font-medium rounded-lg py-2.5 text-sm hover:bg-indigo-700 transition disabled:opacity-60 cursor-pointer"
            >
              {loading ? "Signing in..." : "Log in"}
            </button>
          </form>

          {demoEnabled && (
            <div className="mt-6 pt-5 border-t border-slate-200">
              <p className="text-xs font-medium text-slate-500 uppercase tracking-wide mb-2.5">
                Quick Demo Access
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => handleDemo("student")}
                  className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 transition cursor-pointer"
                >
                  Demo Student
                </button>
                <button
                  type="button"
                  onClick={() => handleDemo("admin")}
                  className="px-3 py-2 rounded-lg border border-indigo-200 bg-indigo-50/70 text-xs font-medium text-indigo-700 hover:bg-indigo-100 transition cursor-pointer"
                >
                  Demo Maintenance Admin
                </button>
              </div>
            </div>
          )}

          <p className="text-sm text-center text-slate-600 mt-6">
            New here?{" "}
            <Link to="/register" className="text-indigo-600 font-medium hover:underline">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
