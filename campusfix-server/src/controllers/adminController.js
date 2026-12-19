import bcrypt from "bcrypt";
import { Complaint, COMPLAINT_CATEGORIES, COMPLAINT_STATUSES } from "../models/Complaint.js";
import { User } from "../models/User.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { HttpError } from "../utils/httpError.js";
import { logger } from "../utils/logger.js";
import { sanitizeText } from "../utils/sanitize.js";

const BCRYPT_COST = 12;

export const getAdminStats = asyncHandler(async (_req, res) => {
  const [total, statusAgg, categoryAgg, resolutionAgg] = await Promise.all([
    Complaint.countDocuments(),
    Complaint.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
    Complaint.aggregate([{ $group: { _id: "$category", count: { $sum: 1 } } }]),
    Complaint.aggregate([
      { $match: { status: "Resolved", resolvedAt: { $ne: null } } },
      {
        $project: {
          durationMs: { $subtract: ["$resolvedAt", "$createdAt"] },
        },
      },
      {
        $group: {
          _id: null,
          avgDurationMs: { $avg: "$durationMs" },
        },
      },
    ]),
  ]);

  const byStatus = Object.fromEntries(COMPLAINT_STATUSES.map((s) => [s, 0]));
  for (const row of statusAgg) {
    if (row._id in byStatus) byStatus[row._id] = row.count;
  }

  const byCategory = Object.fromEntries(COMPLAINT_CATEGORIES.map((c) => [c, 0]));
  for (const row of categoryAgg) {
    if (row._id in byCategory) byCategory[row._id] = row.count;
  }

  const resolvedCount = byStatus.Resolved || 0;
  const resolutionRate = total > 0 ? Number(((resolvedCount / total) * 100).toFixed(2)) : 0;
  const avgDurationMs = resolutionAgg[0]?.avgDurationMs || 0;
  const averageResolutionHours = Number((avgDurationMs / (1000 * 60 * 60)).toFixed(2));

  res.status(200).json({
    total,
    byStatus,
    byCategory,
    resolutionRate,
    averageResolutionHours,
  });
});

export const listStaffUsers = asyncHandler(async (_req, res) => {
  const staff = await User.find({ role: "staff" })
    .select("name email department isActive createdAt")
    .sort({ name: 1 })
    .lean();

  res.status(200).json({ staff });
});

export const createStaffUser = asyncHandler(async (req, res) => {
  const name = sanitizeText(req.body.name);
  const email = req.body.email.toLowerCase();
  const department = sanitizeText(req.body.department);
  const { password } = req.body;

  const existing = await User.exists({ email });
  if (existing) {
    throw new HttpError(409, "Email already registered");
  }

  const hashedPassword = await bcrypt.hash(password, BCRYPT_COST);

  const staffUser = await User.create({
    name,
    email,
    password: hashedPassword,
    department,
    role: "staff",
  });

  logger.info(
    {
      action: "ADMIN_CREATE_STAFF",
      adminId: String(req.user._id),
      staffId: String(staffUser._id),
    },
    "Admin created staff account"
  );

  res.status(201).json({
    user: {
      id: String(staffUser._id),
      name: staffUser.name,
      email: staffUser.email,
      department: staffUser.department,
      role: staffUser.role,
    },
  });
});
