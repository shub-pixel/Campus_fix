import { deleteImage, uploadImageBuffer } from "../config/cloudinary.js";
import { Complaint } from "../models/Complaint.js";
import { Notification } from "../models/Notification.js";
import { User } from "../models/User.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { HttpError } from "../utils/httpError.js";
import { logger } from "../utils/logger.js";
import { sanitizeText } from "../utils/sanitize.js";

const ALLOWED_TRANSITIONS = {
  Pending: ["In Progress"],
  "In Progress": ["Resolved"],
  Resolved: [],
};

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export const createComplaint = asyncHandler(async (req, res) => {
  const title = sanitizeText(req.body.title);
  const description = sanitizeText(req.body.description);
  const location = sanitizeText(req.body.location);
  const { category, priority } = req.body;

  let uploadedPhoto;
  if (req.file) {
    uploadedPhoto = await uploadImageBuffer(req.file.buffer);
  }

  try {
    const complaint = await Complaint.create({
      title,
      description,
      category,
      location,
      priority,
      status: "Pending",
      photo: uploadedPhoto,
      createdBy: req.user._id,
      statusHistory: [
        {
          status: "Pending",
          changedBy: req.user._id,
          note: "Complaint submitted",
          at: new Date(),
        },
      ],
    });

    res.status(201).json({ complaint });
  } catch (err) {
    if (uploadedPhoto?.publicId) {
      await deleteImage(uploadedPhoto.publicId);
    }
    throw err;
  }
});

export const getMyComplaints = asyncHandler(async (req, res) => {
  const { page, limit } = req.query;
  const skip = (page - 1) * limit;

  const [complaints, total] = await Promise.all([
    Complaint.find({ createdBy: req.user._id })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Complaint.countDocuments({ createdBy: req.user._id }),
  ]);

  res.status(200).json({
    complaints,
    pagination: {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit) || 1,
    },
  });
});

export const getComplaintById = asyncHandler(async (req, res) => {
  const complaint = await Complaint.findById(req.params.id)
    .populate("createdBy", "name email department")
    .populate("assignedTo", "name email department")
    .lean();

  if (!complaint) {
    throw new HttpError(404, "Complaint not found");
  }

  const ownerId = String(complaint.createdBy?._id || complaint.createdBy);
  if (req.user.role === "student" && ownerId !== String(req.user._id)) {
    // Return 404 rather than 403 to prevent IDOR resource existence disclosure
    throw new HttpError(404, "Complaint not found");
  }

  res.status(200).json({ complaint });
});

export const listComplaints = asyncHandler(async (req, res) => {
  const { status, category, priority, search, sort, page, limit } = req.query;
  const filter = {};

  if (status) filter.status = status;
  if (category) filter.category = category;
  if (priority) filter.priority = priority;
  if (search) {
    const pattern = new RegExp(escapeRegex(search), "i");
    filter.$or = [{ title: pattern }, { location: pattern }, { description: pattern }];
  }

  const sortMap = {
    newest: { createdAt: -1 },
    oldest: { createdAt: 1 },
    priority: { priority: 1, createdAt: -1 },
  };

  const skip = (page - 1) * limit;

  const [complaints, total] = await Promise.all([
    Complaint.find(filter)
      .populate("createdBy", "name email department")
      .populate("assignedTo", "name email department")
      .sort(sortMap[sort] || sortMap.newest)
      .skip(skip)
      .limit(limit)
      .lean(),
    Complaint.countDocuments(filter),
  ]);

  res.status(200).json({
    complaints,
    pagination: {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit) || 1,
    },
  });
});

export const assignComplaint = asyncHandler(async (req, res) => {
  const { staffId } = req.body;

  const staffUser = await User.findOne({
    _id: staffId,
    role: "staff",
    isActive: true,
  })
    .select("name email department")
    .lean();

  if (!staffUser) {
    throw new HttpError(400, "Assignee must be an active staff member");
  }

  const complaint = await Complaint.findByIdAndUpdate(
    req.params.id,
    { $set: { assignedTo: staffUser._id } },
    { returnDocument: "after" }
  )
    .populate("assignedTo", "name email department")
    .lean();

  if (!complaint) {
    throw new HttpError(404, "Complaint not found");
  }

  await Notification.create({
    user: staffUser._id,
    complaint: complaint._id,
    message: `You have been assigned complaint "${complaint.title}".`,
  });

  logger.info(
    {
      action: "ADMIN_ASSIGN_COMPLAINT",
      adminId: String(req.user._id),
      complaintId: String(complaint._id),
      staffId: String(staffUser._id),
    },
    "Complaint assigned to staff"
  );

  res.status(200).json({ complaint });
});

export const updateComplaintStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;
  const resolutionNotes = req.body.resolutionNotes
    ? sanitizeText(req.body.resolutionNotes)
    : undefined;

  const existing = await Complaint.findById(req.params.id)
    .select("status assignedTo createdBy title")
    .lean();

  if (!existing) {
    throw new HttpError(404, "Complaint not found");
  }

  if (
    req.user.role === "staff" &&
    String(existing.assignedTo || "") !== String(req.user._id)
  ) {
    throw new HttpError(403, "You can only update complaints assigned to you");
  }

  const allowedNext = ALLOWED_TRANSITIONS[existing.status] || [];
  if (!allowedNext.includes(status)) {
    throw new HttpError(
      400,
      `Invalid status transition from "${existing.status}" to "${status}"`
    );
  }

  const condition = {
    _id: req.params.id,
    status: existing.status,
  };
  if (req.user.role === "staff") {
    condition.assignedTo = req.user._id;
  }

  const setFields = { status };
  if (resolutionNotes !== undefined) {
    setFields.resolutionNotes = resolutionNotes;
  }
  if (status === "Resolved") {
    setFields.resolvedAt = new Date();
  }

  const updated = await Complaint.findOneAndUpdate(
    condition,
    {
      $set: setFields,
      $push: {
        statusHistory: {
          status,
          changedBy: req.user._id,
          note: resolutionNotes || `Status updated to ${status}`,
          at: new Date(),
        },
      },
    },
    { returnDocument: "after" }
  ).lean();

  if (!updated) {
    throw new HttpError(409, "Complaint status changed concurrently; please retry");
  }

  await Notification.create({
    user: updated.createdBy,
    complaint: updated._id,
    message: `Your complaint "${updated.title}" status changed to ${status}.`,
  });

  logger.info(
    {
      action: "COMPLAINT_STATUS_UPDATE",
      actorId: String(req.user._id),
      actorRole: req.user.role,
      complaintId: String(updated._id),
      fromStatus: existing.status,
      toStatus: status,
    },
    "Complaint status updated"
  );

  res.status(200).json({ complaint: updated });
});

export const submitFeedback = asyncHandler(async (req, res) => {
  const { rating } = req.body;
  const comment = req.body.comment ? sanitizeText(req.body.comment) : undefined;

  const existing = await Complaint.findById(req.params.id)
    .select("createdBy status feedback")
    .lean();

  if (!existing || String(existing.createdBy) !== String(req.user._id)) {
    throw new HttpError(404, "Complaint not found");
  }

  if (existing.status !== "Resolved") {
    throw new HttpError(400, "Feedback can only be submitted after the complaint is Resolved");
  }

  if (existing.feedback?.rating) {
    throw new HttpError(409, "Feedback has already been submitted for this complaint");
  }

  const updated = await Complaint.findOneAndUpdate(
    {
      _id: req.params.id,
      createdBy: req.user._id,
      status: "Resolved",
      "feedback.rating": { $exists: false },
    },
    {
      $set: {
        feedback: {
          rating,
          ...(comment ? { comment } : {}),
        },
      },
    },
    { returnDocument: "after" }
  ).lean();

  if (!updated) {
    throw new HttpError(409, "Feedback has already been submitted for this complaint");
  }

  res.status(200).json({ complaint: updated });
});
