import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import {
  listDMMessages,
  listThreads,
  listVerifiedTeachers,
  requestDM,
  respondToDMRequest,
  sendDMMessage,
} from "../controllers/dmController.js";

const router = Router();
router.use(requireAuth);

router.get("/teachers", listVerifiedTeachers);
router.get("/", listThreads);
router.post("/request", requestDM);
router.patch("/:threadId/respond", respondToDMRequest);
router.get("/:threadId/messages", listDMMessages);
router.post("/:threadId/messages", sendDMMessage);

export default router;
