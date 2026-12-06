import mongoose from "mongoose";
import Message, { GLOBAL_CHANNELS } from "../models/Message.js";
import Channel from "../models/Channel.js";

const MAX_MESSAGE_LENGTH = 2000;
const ALLOWED_EMOJIS = ["👍", "❤️", "😂", "🔥", "🎉", "👀"];

async function isKnownChannel(slug) {
  if (!slug || typeof slug !== "string") return false;
  const clean = slug.trim().toLowerCase();
  if (GLOBAL_CHANNELS.includes(clean)) return true;
  const exists = await Channel.exists({ slug: clean });
  return Boolean(exists);
}

function emitChannelEvent(req, channel, event, payload) {
  const io = req.app.get("io");
  if (io) {
    io.to(`channel:${channel}`).emit(event, payload);
  }
}

// CREATE: POST /api/messages
export async function sendMessage(req, res) {
  try {
    const student = req.student;
    const { channel: rawChannel, content, type, announcementMeta, replyToId } = req.body || {};

    if (!student) {
      return res.status(401).json({ message: "Please sign in to continue." });
    }

    const channel = typeof rawChannel === "string" ? rawChannel.trim().toLowerCase() : "";
    if (!(await isKnownChannel(channel))) {
      return res.status(400).json({ message: "Unknown chat channel." });
    }

    const cleanContent = typeof content === "string" ? content.trim() : "";
    if (!cleanContent || cleanContent.length > MAX_MESSAGE_LENGTH) {
      return res.status(400).json({ message: "Message must contain 1–2000 characters." });
    }

    const isPrivileged = ["teacher", "moderator", "admin"].includes(student.role);
    const messageType = type === "announcement" && isPrivileged ? "announcement" : "message";

    let replyTo = undefined;
    if (replyToId && mongoose.isValidObjectId(replyToId)) {
      const target = await Message.findById(replyToId).lean();
      if (target && target.channel === channel) {
        replyTo = {
          messageId: target._id,
          anonymousName: target.anonymousName,
          content: target.content.slice(0, 140),
        };
      }
    }

    const message = await Message.create({
      author: student._id,
      anonymousName: student.anonymousName,
      authorRole: student.role,
      channel,
      type: messageType,
      announcementMeta:
        messageType === "announcement" && announcementMeta?.title
          ? {
              title: String(announcementMeta.title).trim().slice(0, 140),
              priority: ["normal", "important", "urgent"].includes(announcementMeta.priority)
                ? announcementMeta.priority
                : "normal",
            }
          : undefined,
      replyTo,
      content: cleanContent,
    });

    const payload = message.toClientJSON();
    emitChannelEvent(req, channel, "message:new", payload);

    return res.status(201).json({ message: payload });
  } catch (error) {
    console.error("Create message error:", error);
    return res.status(500).json({ message: "Couldn't send the message." });
  }
}

// READ: GET /api/messages?channel=general&limit=100
export async function listMessages(req, res) {
  try {
    const channel =
      typeof req.query.channel === "string"
        ? req.query.channel.trim().toLowerCase()
        : "general";

    if (!(await isKnownChannel(channel))) {
      return res.status(400).json({ message: "Unknown chat channel." });
    }

    const requestedLimit = Number.parseInt(req.query.limit, 10);
    const limit = Number.isFinite(requestedLimit)
      ? Math.min(Math.max(requestedLimit, 1), 100)
      : 100;

    const messages = await Message.find({ channel })
      .sort({ createdAt: -1, _id: -1 })
      .limit(limit);

    return res.json({
      messages: messages.reverse().map((m) => m.toClientJSON()),
    });
  } catch (error) {
    console.error("List messages error:", error);
    return res.status(500).json({ message: "Couldn't load messages." });
  }
}

// UPDATE: PATCH /api/messages/:id
export async function editMessage(req, res) {
  try {
    const { id } = req.params;
    const { content } = req.body || {};

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid message ID." });
    }

    const cleanContent = typeof content === "string" ? content.trim() : "";
    if (!cleanContent || cleanContent.length > MAX_MESSAGE_LENGTH) {
      return res.status(400).json({ message: "Message must contain 1–2000 characters." });
    }

    const message = await Message.findOneAndUpdate(
      { _id: id, author: req.student._id },
      { $set: { content: cleanContent } },
      { returnDocument: "after", runValidators: true }
    );

    if (!message) {
      const exists = await Message.exists({ _id: id });
      return res.status(exists ? 403 : 404).json({
        message: exists ? "You can only edit your own messages." : "Message not found.",
      });
    }

    const payload = message.toClientJSON();
    emitChannelEvent(req, payload.channel, "message:updated", payload);

    return res.json({ message: payload });
  } catch (error) {
    console.error("Edit message error:", error);
    return res.status(500).json({ message: "Couldn't edit the message." });
  }
}

// REACT: POST /api/messages/:id/react
export async function toggleReaction(req, res) {
  try {
    const { id } = req.params;
    const { emoji } = req.body || {};

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid message ID." });
    }
    if (!ALLOWED_EMOJIS.includes(emoji)) {
      return res.status(400).json({ message: "Unsupported reaction emoji." });
    }

    const message = await Message.findById(id);
    if (!message) {
      return res.status(404).json({ message: "Message not found." });
    }

    const userIdStr = String(req.student._id);
    const existing = message.reactions.find((r) => r.emoji === emoji);

    if (existing) {
      const idx = existing.users.findIndex((u) => String(u) === userIdStr);
      if (idx >= 0) {
        existing.users.splice(idx, 1);
      } else {
        existing.users.push(req.student._id);
      }
      if (existing.users.length === 0) {
        message.reactions = message.reactions.filter((r) => r.emoji !== emoji);
      }
    } else {
      message.reactions.push({ emoji, users: [req.student._id] });
    }

    await message.save();
    const payload = message.toClientJSON();
    emitChannelEvent(req, payload.channel, "message:reaction", payload);

    return res.json({ message: payload });
  } catch (error) {
    console.error("Toggle reaction error:", error);
    return res.status(500).json({ message: "Couldn't update reaction." });
  }
}

// DELETE: DELETE /api/messages/:id
export async function deleteMessage(req, res) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid message ID." });
    }

    const isModOrAdmin = ["admin", "moderator"].includes(req.student.role);
    const query = isModOrAdmin ? { _id: id } : { _id: id, author: req.student._id };
    const message = await Message.findOneAndDelete(query);

    if (!message) {
      const exists = await Message.exists({ _id: id });
      return res.status(exists ? 403 : 404).json({
        message: exists ? "You can only delete your own messages." : "Message not found.",
      });
    }

    emitChannelEvent(req, message.channel, "message:deleted", {
      messageId: String(message._id),
      channel: message.channel,
    });

    return res.json({
      message: "Message deleted successfully.",
      messageId: String(message._id),
    });
  } catch (error) {
    console.error("Delete message error:", error);
    return res.status(500).json({ message: "Couldn't delete the message." });
  }
}
