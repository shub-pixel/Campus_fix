import { Router } from "express";
import { createStaffUser, getAdminStats, listStaffUsers } from "../controllers/adminController.js";
import { authenticate } from "../middleware/auth.js";
import { authorize } from "../middleware/role.js";
import { validate } from "../middleware/validate.js";
import { createStaffSchema } from "../validators/adminValidator.js";

const router = Router();

router.use(authenticate, authorize("admin"));

router.get("/stats", getAdminStats);
router.get("/staff", listStaffUsers);
router.post("/users", validate({ body: createStaffSchema }), createStaffUser);

export default router;
