import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: "",
    email: "",
    department: "",
    password: "",
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await register(form);
      navigate("/dashboard");
    } catch (err) {
      setError(err.response?.data?.message || err.message || "Registration failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-100 via-indigo-50/40 to-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-200/80 p-8">
        <div className="flex items-center gap-2 mb-6">
          <span className="h-8 w-8 rounded-lg bg-indigo-600 text-white grid place-items-center font-bold">C</span>
          <span className="font-bold text-lg text-slate-900">CampusFix</span>
        </div>

        <h1 className="text-2xl font-bold text-slate-900">Create student account</h1>
        <p className="text-sm text-slate-500 mt-1">Join the campus maintenance portal</p>

        {error && (
          <div className="mt-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="reg-name" className="block text-sm font-medium text-slate-700 mb-1">Full Name</label>
            <input
              id="reg-name"
              required
              minLength={2}
              placeholder="e.g. Aarav Sharma"
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              value={form.name}
              onChange={set("name")}
            />
          </div>

          <div>
            <label htmlFor="reg-email" className="block text-sm font-medium text-slate-700 mb-1">College Email</label>
            <input
              id="reg-email"
              type="email"
              required
              placeholder="you@college.edu"
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              value={form.email}
              onChange={set("email")}
            />
          </div>

          <div>
            <label htmlFor="reg-dept" className="block text-sm font-medium text-slate-700 mb-1">Department</label>
            <input
              id="reg-dept"
              required
              minLength={2}
              placeholder="e.g. Computer Science"
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              value={form.department}
              onChange={set("department")}
            />
          </div>

          <div>
            <label htmlFor="reg-password" className="block text-sm font-medium text-slate-700 mb-1">Password</label>
            <input
              id="reg-password"
              type="password"
              required
              minLength={8}
              pattern="(?=.*[A-Za-z])(?=.*\d).{8,}"
              title="Minimum 8 characters with at least one letter and one number"
              placeholder="Min 8 chars, include letter & number"
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              value={form.password}
              onChange={set("password")}
            />
          </div>

          <button
            disabled={loading}
            className="w-full bg-indigo-600 text-white font-medium rounded-lg py-2.5 text-sm hover:bg-indigo-700 transition disabled:opacity-60 cursor-pointer"
          >
            {loading ? "Creating account..." : "Register"}
          </button>
        </form>

        <p className="text-sm text-center text-slate-600 mt-6">
          Already have an account?{" "}
          <Link to="/login" className="text-indigo-600 font-medium hover:underline">
            Log in
          </Link>
        </p>
      </div>
    </div>
  );
}
