import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import Channel from "../models/Channel.js";

const router = Router();
router.use(requireAuth);

const DEFAULT_GLOBALS = [
  { slug: "general", name: "General", description: "Anything on your mind", kind: "global" },
  { slug: "feedback", name: "Feedback", description: "Course & campus suggestions", kind: "global" },
  { slug: "complaints", name: "Complaints", description: "Raise campus concerns", kind: "global" },
  { slug: "events", name: "Events", description: "What's happening around campus", kind: "global" },
];

router.get("/", async (req, res, next) => {
  try {
    const user = req.student;
    const allChannels = await Channel.find().sort({ kind: 1, name: 1 }).lean();

    if (!allChannels.length) {
      return res.json({ channels: DEFAULT_GLOBALS });
    }

    const userSubjects = new Set((user.subjectRefs || []).map((id) => String(id)));
    const userClasses = new Set([
      ...(user.classRef ? [String(user.classRef)] : []),
      ...(user.assignedClassRefs || []).map((id) => String(id)),
    ]);

    const visible = allChannels.filter((ch) => {
      if (ch.kind === "global") return true;
      if (user.role === "admin" || user.role === "moderator") return true;
      if (ch.subjectRef && userSubjects.has(String(ch.subjectRef))) return true;
      if ((ch.classRefs || []).some((cid) => userClasses.has(String(cid)))) return true;
      return false;
    });

    res.json({ channels: visible });
  } catch (error) {
    next(error);
  }
});

export default router;
