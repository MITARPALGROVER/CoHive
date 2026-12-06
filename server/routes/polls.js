import { Router } from "express";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { createPoll, deletePoll, listPolls, votePoll } from "../controllers/pollController.js";

const router = Router();
router.use(requireAuth);

router.get("/:channelId", listPolls);
router.post("/:channelId", requireRole("teacher", "moderator", "admin"), createPoll);
router.post("/:pollId/vote", votePoll);
router.delete("/:pollId", requireRole("teacher", "moderator", "admin"), deletePoll);

export default router;
