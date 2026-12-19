import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../api/axios";
import { CATEGORIES, PRIORITIES, createDemoComplaint, isBackendUnavailable } from "../api/mockStore";
import Navbar from "../components/Navbar";
import { useAuth } from "../context/AuthContext";

export default function NewComplaint() {
  const { user, demoEnabled } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    title: "",
    description: "",
    category: CATEGORIES[0],
    location: "",
    priority: "Medium",
  });
  const [photo, setPhoto] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handlePhotoChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setError("Photo must be under 5 MB.");
      return;
    }
    setError("");
    setPhoto(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleRemovePhoto = () => {
    setPhoto(null);
    setPreviewUrl(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (photo && photo.size > 5 * 1024 * 1024) {
      return setError("Photo must be under 5 MB");
    }
    setError("");
    setSubmitting(true);

    // Do not set Content-Type manually; Axios sets multipart boundary automatically for FormData
    const data = new FormData();
    data.append("title", form.title);
    data.append("description", form.description);
    data.append("category", form.category);
    data.append("location", form.location);
    data.append("priority", form.priority);
    if (photo) data.append("photo", photo);

    try {
      await api.post("/complaints", data);
      navigate("/dashboard");
    } catch (err) {
      if (demoEnabled && isBackendUnavailable(err)) {
        await createDemoComplaint(form, photo, user);
        navigate("/dashboard");
      } else {
        setError(err.response?.data?.message || "Could not submit complaint");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />

      <main className="max-w-2xl mx-auto px-4 sm:px-6 py-8">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <Link to="/dashboard" className="text-xs font-medium text-indigo-600 hover:underline">
              ← Back to Dashboard
            </Link>
            <h1 className="text-2xl font-bold text-slate-900 mt-1">Report a Campus Issue</h1>
            <p className="text-sm text-slate-500">Provide clear details so maintenance staff can resolve it faster.</p>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 sm:p-8 space-y-5"
        >
          {error && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="cmp-title" className="block text-sm font-medium text-slate-700 mb-1">Issue Title</label>
            <input
              id="cmp-title"
              required
              minLength={3}
              placeholder="e.g. Wi-Fi not working in CS Lab"
              className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              value={form.title}
              onChange={set("title")}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="cmp-category" className="block text-sm font-medium text-slate-700 mb-1">Category</label>
              <select
                id="cmp-category"
                className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                value={form.category}
                onChange={set("category")}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="cmp-location" className="block text-sm font-medium text-slate-700 mb-1">Location</label>
              <input
                id="cmp-location"
                required
                minLength={2}
                placeholder="e.g. Block B, Room 204"
                className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                value={form.location}
                onChange={set("location")}
              />
            </div>
          </div>

          <fieldset>
            <legend className="block text-sm font-medium text-slate-700 mb-1.5">Priority Level</legend>
            <div className="grid grid-cols-3 gap-2.5">
              {PRIORITIES.map((p) => {
                const active = form.priority === p;
                const radioId = `priority-${p.toLowerCase()}`;
                return (
                  <label
                    key={p}
                    htmlFor={radioId}
                    className={`relative py-2 px-3 rounded-xl border text-sm font-medium text-center transition cursor-pointer has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-indigo-500 has-[:focus-visible]:ring-offset-1 ${
                      active
                        ? "bg-indigo-600 text-white border-indigo-600 shadow-xs"
                        : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"
                    }`}
                  >
                    <input
                      id={radioId}
                      type="radio"
                      name="priority"
                      value={p}
                      checked={active}
                      onChange={() => setForm({ ...form, priority: p })}
                      className="sr-only"
                    />
                    {p}
                  </label>
                );
              })}
            </div>
          </fieldset>

          <div>
            <label htmlFor="cmp-description" className="block text-sm font-medium text-slate-700 mb-1">Description</label>
            <textarea
              id="cmp-description"
              required
              minLength={10}
              rows={4}
              placeholder="Describe what happened (min 10 characters), when it started, and any safety concerns..."
              className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              value={form.description}
              onChange={set("description")}
            />
          </div>

          <div>
            <label htmlFor="cmp-photo" className="block text-sm font-medium text-slate-700 mb-1.5">
              Attach Photo <span className="text-slate-400 font-normal">(Optional, JPEG/PNG/WEBP, max 5 MB)</span>
            </label>

            {previewUrl ? (
              <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
                <img src={previewUrl} alt="Preview" className="w-full max-h-60 object-cover" />
                <button
                  type="button"
                  onClick={handleRemovePhoto}
                  className="absolute top-2.5 right-2.5 bg-slate-900/80 text-white text-xs font-medium px-3 py-1.5 rounded-lg hover:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-white cursor-pointer"
                >
                  Remove photo
                </button>
              </div>
            ) : (
              <label
                htmlFor="cmp-photo"
                className="relative flex flex-col items-center justify-center border-2 border-dashed border-slate-300 rounded-xl p-6 text-center hover:border-indigo-400 hover:bg-indigo-50/30 has-[:focus-visible]:border-indigo-600 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-indigo-500 has-[:focus-visible]:bg-indigo-50/40 transition cursor-pointer"
              >
                <span className="text-sm font-medium text-indigo-600">Click or press Enter/Space to upload an image</span>
                <span className="text-xs text-slate-500 mt-1">PNG, JPG, or WEBP up to 5 MB</span>
                <input
                  id="cmp-photo"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  onChange={handlePhotoChange}
                />
              </label>
            )}
          </div>

          <div className="pt-2 flex items-center justify-end gap-3">
            <Link
              to="/dashboard"
              className="px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 transition"
            >
              Cancel
            </Link>
            <button
              disabled={submitting}
              className="bg-indigo-600 text-white text-sm font-medium px-6 py-2.5 rounded-xl hover:bg-indigo-700 transition disabled:opacity-60 cursor-pointer"
            >
              {submitting ? "Submitting..." : "Submit Complaint"}
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}
