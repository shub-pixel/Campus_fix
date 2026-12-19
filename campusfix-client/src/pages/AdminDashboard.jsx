import { useEffect, useMemo, useState } from "react";
import api from "../api/axios";
import {
  CATEGORIES,
  STATUSES,
  getAllDemoComplaints,
  isBackendUnavailable,
  updateDemoComplaintStatus,
} from "../api/mockStore";
import ComplaintModal from "../components/ComplaintModal";
import Navbar from "../components/Navbar";
import { PriorityBadge, StatusBadge } from "../components/StatusBadge";
import { useAuth } from "../context/AuthContext";

function extractComplaints(payload) {
  return Array.isArray(payload) ? payload : payload?.complaints ?? payload?.data ?? [];
}

export default function AdminDashboard() {
  const { user, demoEnabled } = useAuth();
  const [complaints, setComplaints] = useState([]);
  const [staffList, setStaffList] = useState([]);
  const [stats, setStats] = useState(null);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    let active = true;

    api
      .get("/complaints", { params: { page: 1, limit: 50, sort: "newest" } })
      .then((res) => {
        if (active) {
          setComplaints(extractComplaints(res.data));
          setError("");
        }
      })
      .catch((err) => {
        if (!active) return;
        if (demoEnabled && isBackendUnavailable(err)) {
          setComplaints(getAllDemoComplaints());
        } else {
          setError(err.response?.data?.message || "Failed to load complaints queue.");
        }
      });

    if (user?.role === "admin") {
      api
        .get("/admin/staff")
        .then((res) => {
          if (active) setStaffList(res.data?.staff || []);
        })
        .catch(() => {});

      api
        .get("/admin/stats")
        .then((res) => {
          if (active) setStats(res.data);
        })
        .catch(() => {});
    }

    return () => {
      active = false;
    };
  }, [user?.role, demoEnabled]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return complaints.filter((c) => {
      const matchesStatus = statusFilter === "All" || c.status === statusFilter;
      const matchesCategory = categoryFilter === "All" || c.category === categoryFilter;
      const reporter = (c.createdBy?.name || c.studentName || "").toLowerCase();
      const matchesQuery =
        !q ||
        c.title?.toLowerCase().includes(q) ||
        c.location?.toLowerCase().includes(q) ||
        reporter.includes(q);
      return matchesStatus && matchesCategory && matchesQuery;
    });
  }, [complaints, search, statusFilter, categoryFilter]);

  const handleAssign = async (complaintId, staffId) => {
    if (!staffId) return;
    setError("");
    try {
      const res = await api.patch(`/complaints/${complaintId}/assign`, { staffId });
      const updated = res.data?.complaint;
      if (updated) {
        setComplaints((prev) => prev.map((c) => (c._id === complaintId ? updated : c)));
      }
    } catch (err) {
      setError(err.response?.data?.message || "Failed to assign complaint.");
    }
  };

  const handleStatusChange = async (id, status, resolutionNotes) => {
    setError("");
    try {
      const res = await api.patch(`/complaints/${id}/status`, {
        status,
        ...(resolutionNotes ? { resolutionNotes } : {}),
      });
      const updated = res.data?.complaint;
      if (updated) {
        setComplaints((prev) => prev.map((c) => (c._id === id ? { ...c, ...updated } : c)));
        setSelected((prev) => (prev && prev._id === id ? { ...prev, ...updated } : prev));
      }
    } catch (err) {
      if (demoEnabled && isBackendUnavailable(err)) {
        const updatedList = updateDemoComplaintStatus(id, status);
        setComplaints(updatedList);
        setSelected((prev) => (prev && prev._id === id ? { ...prev, status } : prev));
      } else {
        throw err;
      }
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Maintenance Queue</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Review student complaints across campus, assign staff, and update resolution statuses.
          </p>
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
            {error}
          </div>
        )}

        {stats && (
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <p className="text-xs font-medium text-slate-500">Total Complaints</p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{stats.total}</p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <p className="text-xs font-medium text-slate-500">Pending</p>
              <p className="text-2xl font-bold text-amber-600 mt-1">{stats.byStatus?.Pending ?? 0}</p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <p className="text-xs font-medium text-slate-500">Resolution Rate</p>
              <p className="text-2xl font-bold text-emerald-600 mt-1">{stats.resolutionRate}%</p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <p className="text-xs font-medium text-slate-500">Avg Resolution</p>
              <p className="text-2xl font-bold text-sky-600 mt-1">{stats.averageResolutionHours}h</p>
            </div>
          </section>
        )}

        <section className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
          <input
            type="search"
            placeholder="Search by title, location, or student..."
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
              className="border border-slate-300 rounded-lg px-3 py-1.5 text-xs font-medium bg-white text-slate-700"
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
          {filtered.length === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500">
              No complaints match your current filter.
            </div>
          ) : (
            filtered.map((c) => {
              const reporter = c.createdBy?.name || c.studentName;
              const assignedId = c.assignedTo?._id || c.assignedTo || "";
              return (
                <article
                  key={c._id}
                  className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span className="text-xs font-medium text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded">
                        {c.category}
                      </span>
                      <PriorityBadge priority={c.priority || "Medium"} />
                      <StatusBadge status={c.status} />
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelected(c)}
                      className="text-left font-semibold text-slate-900 hover:text-indigo-600 focus:outline-none focus:underline transition cursor-pointer"
                    >
                      {c.title}
                    </button>
                    <p className="text-sm text-slate-500 mt-0.5">
                      {c.location}
                      {reporter ? ` · Reported by ${reporter}` : ""}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {user?.role === "admin" && staffList.length > 0 && (
                      <select
                        aria-label={`Assign staff for ${c.title}`}
                        value={assignedId}
                        onChange={(e) => handleAssign(c._id, e.target.value)}
                        className="border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-medium bg-white text-slate-700"
                      >
                        <option value="">Assign staff...</option>
                        {staffList.map((s) => (
                          <option key={s._id} value={s._id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    )}

                    <button
                      type="button"
                      onClick={() => setSelected(c)}
                      className="px-3 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-medium hover:bg-indigo-100 cursor-pointer"
                    >
                      {c.status === "Resolved" ? "Details" : "Update / Details"}
                    </button>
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
        isStaffOrAdmin
        onStatusChange={handleStatusChange}
      />
    </div>
  );
}
