import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { User } from "../models/User.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { HttpError } from "../utils/httpError.js";

export const authenticate = asyncHandler(async (req, _res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    throw new HttpError(401, "Authentication required");
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    throw new HttpError(401, "Authentication required");
  }

  let payload;
  try {
    payload = jwt.verify(token, env.JWT_SECRET, {
      algorithms: ["HS256"],
    });
  } catch {
    throw new HttpError(401, "Invalid or expired token");
  }

  // Re-check DB so deactivated or deleted users are rejected immediately
  const user = await User.findById(payload.sub)
    .select("name email department role isActive")
    .lean();

  if (!user || !user.isActive) {
    throw new HttpError(401, "Invalid or expired token");
  }

  req.user = user;
  next();
});
