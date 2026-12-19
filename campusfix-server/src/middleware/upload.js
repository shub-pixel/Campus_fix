import { fileTypeFromBuffer } from "file-type";
import multer from "multer";
import { HttpError } from "../utils/httpError.js";

const ALLOWED_IMAGE_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;

const multerUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: 1,
  },
});

export function uploadPhoto(req, res, next) {
  multerUpload.single("photo")(req, res, async (err) => {
    if (err) return next(err);
    if (!req.file) return next();

    try {
      // Inspect actual magic bytes instead of trusting extension or Content-Type header
      const detected = await fileTypeFromBuffer(req.file.buffer);
      if (!detected || !ALLOWED_IMAGE_MIME_TYPES.has(detected.mime)) {
        return next(new HttpError(400, "Only valid JPEG, PNG, or WEBP images are allowed"));
      }
      req.file.detectedMime = detected.mime;
      next();
    } catch (verifyErr) {
      next(verifyErr);
    }
  });
}
