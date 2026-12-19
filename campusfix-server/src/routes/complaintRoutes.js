import { Router } from "express";
import {
  assignComplaint,
  createComplaint,
  getComplaintById,
  getMyComplaints,
  listComplaints,
  submitFeedback,
  updateComplaintStatus,
} from "../controllers/complaintController.js";
import { authenticate } from "../middleware/auth.js";
import { authorize } from "../middleware/role.js";
import { uploadPhoto } from "../middleware/upload.js";
import { validate } from "../middleware/validate.js";
import { idParamSchema } from "../validators/common.js";
import {
  assignComplaintSchema,
  createComplaintSchema,
  feedbackSchema,
  listComplaintsQuerySchema,
  mineQuerySchema,
  updateStatusSchema,
} from "../validators/complaintValidator.js";

const router = Router();

router.use(authenticate);

router.post(
  "/",
  authorize("student"),
  uploadPhoto,
  validate({ body: createComplaintSchema }),
  createComplaint
);

router.get("/mine", authorize("student"), validate({ query: mineQuerySchema }), getMyComplaints);

router.get(
  "/",
  authorize("staff", "admin"),
  validate({ query: listComplaintsQuerySchema }),
  listComplaints
);

router.get(
  "/:id",
  authorize("student", "staff", "admin"),
  validate({ params: idParamSchema }),
  getComplaintById
);

router.post(
  "/:id/feedback",
  authorize("student"),
  validate({ params: idParamSchema, body: feedbackSchema }),
  submitFeedback
);

router.patch(
  "/:id/assign",
  authorize("admin"),
  validate({ params: idParamSchema, body: assignComplaintSchema }),
  assignComplaint
);

router.patch(
  "/:id/status",
  authorize("staff", "admin"),
  validate({ params: idParamSchema, body: updateStatusSchema }),
  updateComplaintStatus
);

export default router;
