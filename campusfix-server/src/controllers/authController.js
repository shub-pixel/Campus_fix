import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { User } from "../models/User.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { HttpError } from "../utils/httpError.js";
import { logger } from "../utils/logger.js";
import { sanitizeText } from "../utils/sanitize.js";

const BCRYPT_COST = 12;
const MAX_FAILED_ATTEMPTS = 5;
const LOCK_DURATION_MS = 15 * 60 * 1000;

function signToken(user) {
  return jwt.sign(
    { sub: String(user._id), role: user.role },
    env.JWT_SECRET,
    { algorithm: "HS256", expiresIn: env.JWT_EXPIRES_IN }
  );
}

function formatAuthUser(user) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    department: user.department,
    role: user.role,
  };
}

export const register = asyncHandler(async (req, res) => {
  // Allow-list fields explicitly and hardcode role to "student"
  const name = sanitizeText(req.body.name);
  const email = req.body.email.toLowerCase();
  const department = sanitizeText(req.body.department);
  const { password } = req.body;

  const existing = await User.exists({ email });
  if (existing) {
    throw new HttpError(409, "Email already registered");
  }

  const hashedPassword = await bcrypt.hash(password, BCRYPT_COST);

  const user = await User.create({
    name,
    email,
    password: hashedPassword,
    department,
    role: "student",
  });

  const token = signToken(user);
  logger.info({ userId: String(user._id), role: user.role }, "Student registered");

  res.status(201).json({
    token,
    user: formatAuthUser(user),
  });
});

export const login = asyncHandler(async (req, res) => {
  const email = req.body.email.toLowerCase();
  const { password } = req.body;

  const user = await User.findOne({ email }).select("+password +failedLoginAttempts +lockUntil");
  if (!user || !user.isActive) {
    throw new HttpError(401, "Invalid credentials");
  }

  if (user.isLocked()) {
    throw new HttpError(423, "Account temporarily locked due to failed login attempts. Try again later.");
  }

  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) {
    const nextAttempts = (user.failedLoginAttempts || 0) + 1;
    const update = { failedLoginAttempts: nextAttempts };

    if (nextAttempts >= MAX_FAILED_ATTEMPTS) {
      update.lockUntil = new Date(Date.now() + LOCK_DURATION_MS);
      logger.warn({ userId: String(user._id) }, "Account locked after repeated failed logins");
    }

    await User.updateOne({ _id: user._id }, { $set: update });
    throw new HttpError(401, "Invalid credentials");
  }

  if (user.failedLoginAttempts > 0 || user.lockUntil) {
    await User.updateOne(
      { _id: user._id },
      { $set: { failedLoginAttempts: 0, lockUntil: null } }
    );
  }

  const token = signToken(user);
  res.status(200).json({
    token,
    user: formatAuthUser(user),
  });
});

export const getMe = asyncHandler(async (req, res) => {
  res.status(200).json({
    user: {
      id: String(req.user._id),
      name: req.user.name,
      email: req.user.email,
      department: req.user.department,
      role: req.user.role,
    },
  });
});
