import { useEffect, useRef, useState } from "react";
import { PriorityBadge, StatusBadge } from "./StatusBadge";

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

const NEXT_STATUS = {
  Pending: "In Progress",
  "In Progress": "Resolved",
};

export default function ComplaintModal({
  complaint,
  onClose,
  isStaffOrAdmin = false,
  onStatusChange,
  onSubmitFeedback,
}) {
  const [notes, setNotes] = useState("");
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [actionError, setActionError] = useState("");
  const [busy, setBusy] = useState(false);
  const dialogPanelRef = useRef(null);
  const closeBtnRef = useRef(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const isOpen = Boolean(complaint);

  useEffect(() => {
    if (!isOpen) return;

    const previouslyFocused = document.activeElement;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    // Move initial focus inside the dialog after mount
    const rafId = requestAnimationFrame(() => {
      closeBtnRef.current?.focus();
    });

    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onCloseRef.current?.();
        return;
      }
      if (e.key !== "Tab" || !dialogPanelRef.current) return;

      const focusables = Array.from(dialogPanelRef.current.querySelectorAll(FOCUSABLE_SELECTOR));
      if (focusables.length === 0) {
        e.preventDefault();
        return;
      }

      const first = focusables[0];
      const last = focusables[focusables.length - 1];

      if (!dialogPanelRef.current.contains(document.activeElement)) {
        e.preventDefault();
        first.focus();
      } else if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      cancelAnimationFrame(rafId);
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = prevOverflow;
      if (previouslyFocused && typeof previouslyFocused.focus === "function") {
        previouslyFocused.focus();
      }
    };
  }, [isOpen]);

  if (!complaint) return null;

  const photoSrc = complaint.photo?.url || complaint.photoUrl;
  const reporterName = complaint.createdBy?.name || complaint.studentName;
  const reporterDept = complaint.createdBy?.department || complaint.department;
  const nextStatus = NEXT_STATUS[complaint.status];

  const formattedDate = complaint.createdAt
    ? new Date(complaint.createdAt).toLocaleString(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "Just now";

  const handleAdvanceStatus = async () => {
    if (!nextStatus || !onStatusChange) return;
    setActionError("");
    if (nextStatus === "Resolved" && notes.trim().length < 3) {
      setActionError("Resolution notes are required (min 3 characters) when resolving a complaint.");
      return;
    }
    setBusy(true);
    try {
      await onStatusChange(complaint._id, nextStatus, notes.trim() || undefined);
      setNotes("");
    } catch (err) {
      setActionError(err.response?.data?.message || err.message || "Could not update status");
    } finally {
      setBusy(false);
    }
  };

  const handleFeedbackSubmit = async (e) => {
    e.preventDefault();
    if (!onSubmitFeedback) return;
    setActionError("");
    setBusy(true);
    try {
      await onSubmitFeedback(complaint._id, {
        rating: Number(rating),
        ...(comment.trim() ? { comment: comment.trim() } : {}),
      });
    } catch (err) {
      setActionError(err.response?.data?.message || err.message || "Could not submit feedback");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={complaint.title}
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        ref={dialogPanelRef}
        className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-xl max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6 border-b border-slate-100 flex items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <StatusBadge status={complaint.status} />
              <PriorityBadge priority={complaint.priority} />
              <span className="text-xs font-medium text-indigo-700 bg-indigo-50 px-2.5 py-0.5 rounded">
                {complaint.category}
              </span>
            </div>
            <h2 className="text-xl font-bold text-slate-900">{complaint.title}</h2>
          </div>

          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Close details"
            className="text-slate-400 hover:text-slate-700 rounded-lg p-1.5 hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition cursor-pointer"
          >
            ✕
          </button>
        </div>

        <div className="p-6 space-y-5">
          {actionError && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm">
              {actionError}
            </div>
          )}

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">Description</h3>
            <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
              {complaint.description || "No detailed description provided."}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 rounded-xl p-4 border border-slate-200/70 text-sm">
            <div>
              <p className="text-xs text-slate-500">Location</p>
              <p className="font-medium text-slate-800 mt-0.5">{complaint.location}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Reported On</p>
              <p className="font-medium text-slate-800 mt-0.5">{formattedDate}</p>
            </div>
            {reporterName && (
              <div>
                <p className="text-xs text-slate-500">Reported By</p>
                <p className="font-medium text-slate-800 mt-0.5">
                  {reporterName}
                  {reporterDept ? ` (${reporterDept})` : ""}
                </p>
              </div>
            )}
            {complaint.assignedTo?.name && (
              <div>
                <p className="text-xs text-slate-500">Assigned Staff</p>
                <p className="font-medium text-slate-800 mt-0.5">{complaint.assignedTo.name}</p>
              </div>
            )}
            <div>
              <p className="text-xs text-slate-500">Ticket ID</p>
              <p className="font-mono text-xs text-slate-700 mt-1">{complaint._id}</p>
            </div>
          </div>

          {complaint.resolutionNotes && (
            <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-700 mb-1">
                Resolution Notes
              </h3>
              <p className="text-sm text-emerald-900">{complaint.resolutionNotes}</p>
            </div>
          )}

          {photoSrc && (
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">Attached Photo</h3>
              <img
                src={photoSrc}
                alt={complaint.title}
                loading="lazy"
                className="w-full max-h-72 object-cover rounded-xl border border-slate-200"
              />
            </div>
          )}

          {isStaffOrAdmin && nextStatus && onStatusChange && (
            <div className="pt-3 border-t border-slate-100 space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Advance Status → {nextStatus}
              </h3>
              <textarea
                rows={2}
                placeholder={
                  nextStatus === "Resolved"
                    ? "Required: describe how the issue was resolved..."
                    : "Optional note (e.g. Technician assigned)"
                }
                className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
              <button
                type="button"
                disabled={busy}
                onClick={handleAdvanceStatus}
                className="bg-indigo-600 text-white text-sm font-medium px-4 py-2 rounded-lg hover:bg-indigo-700 transition disabled:opacity-60 cursor-pointer"
              >
                {busy ? "Updating..." : `Mark as ${nextStatus}`}
              </button>
            </div>
          )}

          {!isStaffOrAdmin && complaint.status === "Resolved" && (
            <div className="pt-3 border-t border-slate-100">
              {complaint.feedback?.rating ? (
                <div className="bg-slate-50 rounded-xl p-4 border border-slate-200">
                  <p className="text-xs font-semibold text-slate-500 uppercase">Your Feedback</p>
                  <p className="text-sm font-semibold text-slate-900 mt-1">
                    Rating: {complaint.feedback.rating} / 5
                  </p>
                  {complaint.feedback.comment && (
                    <p className="text-sm text-slate-600 mt-1">{complaint.feedback.comment}</p>
                  )}
                </div>
              ) : (
                onSubmitFeedback && (
                  <form onSubmit={handleFeedbackSubmit} className="space-y-3">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Rate Resolution
                    </h3>
                    <div className="flex items-center gap-2">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setRating(n)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                            rating === n
                              ? "bg-indigo-600 text-white border-indigo-600"
                              : "bg-white text-slate-700 border-slate-300"
                          }`}
                        >
                          {n} ★
                        </button>
                      ))}
                    </div>
                    <textarea
                      rows={2}
                      placeholder="Optional feedback comment..."
                      className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                    />
                    <button
                      disabled={busy}
                      className="bg-emerald-600 text-white text-sm font-medium px-4 py-2 rounded-lg hover:bg-emerald-700 transition disabled:opacity-60 cursor-pointer"
                    >
                      {busy ? "Submitting..." : "Submit Feedback"}
                    </button>
                  </form>
                )
              )}
            </div>
          )}
        </div>

        <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end rounded-b-2xl">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 transition cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
