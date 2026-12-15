import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { getAccessibleChannelsForUser } from "../utils/channelAccess.js";

const router = Router();
router.use(requireAuth);

router.get("/", async (req, res, next) => {
  try {
    const channels = await getAccessibleChannelsForUser(req.student);
    res.json({ channels });
  } catch (error) {
    next(error);
  }
});

export default router;
