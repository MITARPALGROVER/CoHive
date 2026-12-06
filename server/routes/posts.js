import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import {
  commentOnPost,
  createPost,
  deletePost,
  listPosts,
  votePost,
} from "../controllers/postController.js";

const router = Router();
router.use(requireAuth);

router.get("/:channelId", listPosts);
router.post("/:channelId", createPost);
router.post("/:postId/vote", votePost);
router.post("/:postId/comment", commentOnPost);
router.delete("/:postId", deletePost);

export default router;
