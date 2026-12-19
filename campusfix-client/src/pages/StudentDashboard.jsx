import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api/axios";
import { CATEGORIES, STATUSES, getDemoComplaints, isBackendUnavailable } from "../api/mockStore";
import ComplaintModal from "../components/ComplaintModal";
import Navbar from "../components/Navbar";
import { PriorityBadge, StatusBadge } from "../components/StatusBadge";
import { useAuth } from "../context/AuthContext";

function extractComplaints(payload) {
  return Array.isArray(payload) ? payload : payload?.complaints ?? payload?.data ?? [];
}

export default function StudentDashboard() {
  const { user, demoEnabled } = useAuth();
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    let active = true;
    api
      .get("/complaints/mine", { params: { page: 1, limit: 50 } })
      .then((res) => {
        if (active) {
          setComplaints(extractComplaints(res.data));
          setError("");
        }
      })
      .catch((err) => {
        if (!active) return;
        if (demoEnabled && isBackendUnavailable(err)) {
          setComplaints(getDemoComplaints(user));
        } else {
          setError(err.response?.data?.message || "Failed to load complaints from server.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user, demoEnabled]);

  const stats = useMemo(
    () => ({
      total: complaints.length,
      pending: complaints.filter((c) => c.status === "Pending").length,
      inProgress: complaints.filter((c) => c.status === "In Progress").length,
      resolved: complaints.filter((c) => c.status === "Resolved").length,
    }),
    [complaints]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return complaints.filter((c) => {
      const matchesStatus = statusFilter === "All" || c.status === statusFilter;
      const matchesCategory = categoryFilter === "All" || c.category === categoryFilter;
      const matchesQuery =
        !q ||
        c.title?.toLowerCase().includes(q) ||
        c.location?.toLowerCase().includes(q) ||
        c.category?.toLowerCase().includes(q);
      return matchesStatus && matchesCategory && matchesQuery;
    });
  }, [complaints, search, statusFilter, categoryFilter]);

  const handleSubmitFeedback = async (id, payload) => {
    const res = await api.post(`/complaints/${id}/feedback`, payload);
    const updated = res.data?.complaint;
    if (updated) {
      setComplaints((prev) => prev.map((c) => (c._id === id ? updated : c)));
      setSelected(updated);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Hi, {user?.name}</h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Track your reported campus issues and check maintenance progress.
            </p>
          </div>
          <Link
            to="/complaints/new"
            className="inline-flex items-center justify-center gap-2 bg-indigo-600 text-white text-sm font-medium px-4 py-2.5 rounded-xl shadow-sm hover:bg-indigo-700 transition"
          >
            <span>+</span> New Complaint
          </Link>
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
            {error}
          </div>
        )}

        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <StatCard label="Total Reports" value={stats.total} accent="text-slate-900" />
          <StatCard label="Pending" value={stats.pending} accent="text-amber-600" />
          <StatCard label="In Progress" value={stats.inProgress} accent="text-sky-600" />
          <StatCard label="Resolved" value={stats.resolved} accent="text-emerald-600" />
        </section>

        <section className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
          <input
            type="search"
            placeholder="Search by title, location, or category..."
            className="flex-1 border border-slate-300 rounded-xl px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <div className="flex flex-wrap items-center gap-2">
            {["All", ...STATUSES].map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                  statusFilter === status
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {status}
              </button>
            ))}

            <select
              aria-label="Filter by category"
              className="border border-slate-300 rounded-lg px-3 py-1.5 text-xs font-medium bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <option value="All">All Categories</option>
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
        </section>

        <section className="space-y-3">
          {loading ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
              Loading your complaints...
            </div>
          ) : filtered.length === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center">
              <p className="text-base font-semibold text-slate-800">
                {complaints.length === 0 ? "No complaints submitted yet" : "No matching complaints"}
              </p>
              <p className="text-sm text-slate-500 mt-1">
                {complaints.length === 0
                  ? "Spot a broken fan, Wi-Fi outage, or leak? Report it in under a minute."
                  : "Try clearing your search or changing the active filters."}
              </p>
              {complaints.length === 0 && (
                <Link
                  to="/complaints/new"
                  className="inline-block mt-4 bg-indigo-600 text-white text-sm font-medium px-4 py-2 rounded-lg hover:bg-indigo-700 transition"
                >
                  Report your first issue
                </Link>
              )}
            </div>
          ) : (
            filtered.map((c) => {
              const photoSrc = c.photo?.url || c.photoUrl;
              return (
                <article
                  key={c._id}
                  role="button"
                  tabIndex={0}
                  onClick={() => setSelected(c)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setSelected(c);
                    }
                  }}
                  className="bg-white border border-slate-200 rounded-2xl p-5 hover:border-indigo-300 hover:shadow-sm transition cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-4 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <div className="flex items-start gap-4 min-w-0">
                    {photoSrc && (
                      <img
                        src={photoSrc}
                        alt={`Attachment for ${c.title}`}
                        loading="lazy"
                        className="h-14 w-14 rounded-xl object-cover border border-slate-200 shrink-0"
                      />
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <span className="text-xs font-medium text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded">
                          {c.category}
                        </span>
                        <PriorityBadge priority={c.priority || "Medium"} />
                      </div>
                      <h2 className="font-semibold text-slate-900 truncate">{c.title}</h2>
                      <p className="text-sm text-slate-500 mt-0.5">
                        {c.location}
                        {c.createdAt ? ` · ${new Date(c.createdAt).toLocaleDateString()}` : ""}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                    <StatusBadge status={c.status} />
                    <span className="text-xs font-medium text-slate-400">View →</span>
                  </div>
                </article>
              );
            })
          )}
        </section>
      </main>

      <ComplaintModal
        complaint={selected}
        onClose={() => setSelected(null)}
        onSubmitFeedback={handleSubmitFeedback}
      />
    </div>
  );
}

function StatCard({ label, value, accent }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className={`text-2xl font-bold mt-1 ${accent}`}>{value}</p>
    </div>
  );
}
