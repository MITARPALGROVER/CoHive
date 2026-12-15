import mongoose from "mongoose";
import Post from "../models/Post.js";
import { canUserAccessChannel } from "../utils/channelAccess.js";

function emitPostEvent(req, channel, event, payload) {
  const io = req.app.get("io");
  if (io) {
    io.to(`channel:${channel}`).emit(event, payload);
  }
}

export async function listPosts(req, res, next) {
  try {
    const channel = (req.params.channelId || "general").trim().toLowerCase();
    if (!(await canUserAccessChannel(req.student, channel))) {
      return res.status(403).json({ message: "You do not have access to this channel." });
    }
    const sort = req.query.sort === "votes" ? "votes" : "recent";

    const posts = await Post.find({ channel }).sort({ createdAt: -1 }).limit(100);
    const formatted = posts.map((p) => p.toClientJSON(req.student._id));

    if (sort === "votes") {
      formatted.sort((a, b) => b.score - a.score || new Date(b.createdAt) - new Date(a.createdAt));
    }

    res.json({ posts: formatted });
  } catch (error) {
    next(error);
  }
}

export async function createPost(req, res, next) {
  try {
    const channel = (req.params.channelId || "general").trim().toLowerCase();
    if (!(await canUserAccessChannel(req.student, channel))) {
      return res.status(403).json({ message: "You do not have access to this channel." });
    }
    const { title, content } = req.body || {};

    const cleanContent = typeof content === "string" ? content.trim() : "";
    if (!cleanContent || cleanContent.length > 4000) {
      return res.status(400).json({ message: "Post content must be 1–4000 characters." });
    }

    const post = await Post.create({
      author: req.student._id,
      anonymousName: req.student.anonymousName,
      authorRole: req.student.role,
      channel,
      title: typeof title === "string" ? title.trim().slice(0, 160) : "",
      content: cleanContent,
    });

    const payload = post.toClientJSON(req.student._id);
    emitPostEvent(req, channel, "post:new", payload);

    res.status(201).json({ post: payload });
  } catch (error) {
    next(error);
  }
}

export async function votePost(req, res, next) {
  try {
    const { postId } = req.params;
    const { vote } = req.body || {};

    if (!mongoose.isValidObjectId(postId)) {
      return res.status(400).json({ message: "Invalid post ID." });
    }

    const post = await Post.findById(postId);
    if (!post) {
      return res.status(404).json({ message: "Post not found." });
    }

    const userId = req.student._id;
    const userStr = String(userId);

    post.upvotes = post.upvotes.filter((id) => String(id) !== userStr);
    post.downvotes = post.downvotes.filter((id) => String(id) !== userStr);

    if (vote === "up") {
      post.upvotes.push(userId);
    } else if (vote === "down") {
      post.downvotes.push(userId);
    }

    await post.save();
    const payload = post.toClientJSON(userId);
    emitPostEvent(req, post.channel, "post:updated", payload);

    res.json({ post: payload });
  } catch (error) {
    next(error);
  }
}

export async function commentOnPost(req, res, next) {
  try {
    const { postId } = req.params;
    const { content } = req.body || {};

    if (!mongoose.isValidObjectId(postId)) {
      return res.status(400).json({ message: "Invalid post ID." });
    }

    const cleanContent = typeof content === "string" ? content.trim() : "";
    if (!cleanContent || cleanContent.length > 1000) {
      return res.status(400).json({ message: "Comment must be 1–1000 characters." });
    }

    const post = await Post.findById(postId);
    if (!post) {
      return res.status(404).json({ message: "Post not found." });
    }

    post.comments.push({
      author: req.student._id,
      anonymousName: req.student.anonymousName,
      authorRole: req.student.role,
      content: cleanContent,
    });

    await post.save();
    const payload = post.toClientJSON(req.student._id);
    emitPostEvent(req, post.channel, "post:updated", payload);

    res.status(201).json({ post: payload });
  } catch (error) {
    next(error);
  }
}

export async function deletePost(req, res, next) {
  try {
    const { postId } = req.params;
    if (!mongoose.isValidObjectId(postId)) {
      return res.status(400).json({ message: "Invalid post ID." });
    }

    const isModOrAdmin = ["admin", "moderator"].includes(req.student.role);
    const query = isModOrAdmin ? { _id: postId } : { _id: postId, author: req.student._id };
    const post = await Post.findOneAndDelete(query);

    if (!post) {
      const exists = await Post.exists({ _id: postId });
      return res.status(exists ? 403 : 404).json({
        message: exists ? "You can only delete your own posts." : "Post not found.",
      });
    }

    emitPostEvent(req, post.channel, "post:deleted", { postId: String(post._id), channel: post.channel });
    res.json({ message: "Post deleted.", postId: String(post._id) });
  } catch (error) {
    next(error);
  }
}
