import multer from "multer";
import { HttpError } from "../utils/httpError.js";
import { logger } from "../utils/logger.js";

export function notFoundHandler(_req, _res, next) {
  next(new HttpError(404, "Resource not found"));
}

export function errorHandler(err, req, res, _next) {
  let statusCode = err.statusCode || 500;
  let message = err.message || "Internal server error";

  if (err instanceof multer.MulterError) {
    statusCode = 400;
    if (err.code === "LIMIT_FILE_SIZE") {
      message = "Uploaded photo must be 5 MB or smaller";
    } else if (err.code === "LIMIT_UNEXPECTED_FILE") {
      message = "Unexpected file upload field";
    } else {
      message = "Invalid file upload";
    }
  } else if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
    statusCode = 400;
    message = "Malformed JSON body";
  } else if (err.name === "CastError") {
    statusCode = 400;
    message = "Invalid identifier";
  } else if (err.name === "ValidationError") {
    statusCode = 400;
    message = "Validation failed";
  } else if (err.code === 11000) {
    statusCode = 409;
    message = "Duplicate record already exists";
  } else if (err.name === "JsonWebTokenError" || err.name === "TokenExpiredError") {
    statusCode = 401;
    message = "Invalid or expired token";
  }

  if (statusCode >= 500) {
    logger.error({ err: err.message, method: req.method, path: req.originalUrl }, "Unhandled server error");
    message = "Internal server error";
  }

  res.status(statusCode).json({ message });
}
