import { Router } from "express";
import { requireAuth, requireRole } from "../middleware/auth.js";
import {
  assignTeacherChannels,
  deleteStudent,
  deleteTeacher,
  getStats,
  listAllGroups,
  listClasses,
  listStudents,
  listTeachers,
  updateStudent,
  verifyTeacher,
} from "../controllers/adminController.js";

const router = Router();
router.use(requireAuth, requireRole("admin", "teacher"));

router.get("/stats", getStats);
router.get("/students", listStudents);
router.get("/teachers", listTeachers);
router.get("/classes", listClasses);
router.get("/groups", requireRole("admin"), listAllGroups);

router.put("/students/:id", requireRole("admin"), updateStudent);
router.delete("/students/:id", requireRole("admin"), deleteStudent);

router.put("/teachers/:id/verify", requireRole("admin"), verifyTeacher);
router.delete("/teachers/:id", requireRole("admin"), deleteTeacher);
router.put("/teachers/:id/assign", requireRole("admin"), assignTeacherChannels);

export default router;
