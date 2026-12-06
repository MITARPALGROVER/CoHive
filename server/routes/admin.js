import { Router } from "express";
import { requireAuth, requireRole } from "../middleware/auth.js";
import {
  assignTeacherClasses,
  deleteStudent,
  getStats,
  listClasses,
  listStudents,
  listTeachers,
  updateStudent,
} from "../controllers/adminController.js";

const router = Router();
router.use(requireAuth, requireRole("admin", "teacher"));

router.get("/stats", getStats);
router.get("/students", listStudents);
router.get("/teachers", listTeachers);
router.get("/classes", listClasses);
router.put("/students/:id", requireRole("admin"), updateStudent);
router.delete("/students/:id", requireRole("admin"), deleteStudent);
router.put("/teachers/:id/assign", requireRole("admin"), assignTeacherClasses);

export default router;
