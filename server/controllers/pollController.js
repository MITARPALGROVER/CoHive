import mongoose from "mongoose";
import Poll from "../models/Poll.js";
import { canUserAccessChannel } from "../utils/channelAccess.js";

function emitPollEvent(req, channel, event, payload) {
  const io = req.app.get("io");
  if (io) {
    io.to(`channel:${channel}`).emit(event, payload);
  }
}

export async function listPolls(req, res, next) {
  try {
    const channel = (req.params.channelId || "general").trim().toLowerCase();
    if (!(await canUserAccessChannel(req.student, channel))) {
      return res.status(403).json({ message: "You do not have access to this channel." });
    }
    const polls = await Poll.find({ channel }).sort({ createdAt: -1 }).limit(50);
    res.json({ polls: polls.map((p) => p.toClientJSON(req.student._id)) });
  } catch (error) {
    next(error);
  }
}

export async function createPoll(req, res, next) {
  try {
    const channel = (req.params.channelId || "general").trim().toLowerCase();
    if (!(await canUserAccessChannel(req.student, channel))) {
      return res.status(403).json({ message: "You do not have access to this channel." });
    }
    const { question, options, closesAt } = req.body || {};

    const cleanQuestion = typeof question === "string" ? question.trim() : "";
    if (cleanQuestion.length < 3 || cleanQuestion.length > 300) {
      return res.status(400).json({ message: "Poll question must be 3–300 characters." });
    }

    const cleanOptions = Array.isArray(options)
      ? options.map((opt) => (typeof opt === "string" ? opt.trim() : "")).filter(Boolean)
      : [];

    if (cleanOptions.length < 2 || cleanOptions.length > 8) {
      return res.status(400).json({ message: "Provide between 2 and 8 non-empty options." });
    }

    const poll = await Poll.create({
      author: req.student._id,
      anonymousName: req.student.anonymousName,
      authorRole: req.student.role,
      channel,
      question: cleanQuestion,
      options: cleanOptions.map((text) => ({ text: text.slice(0, 160), votes: [] })),
      closesAt: closesAt ? new Date(closesAt) : null,
    });

    const payload = poll.toClientJSON(req.student._id);
    emitPollEvent(req, channel, "poll:new", payload);

    res.status(201).json({ poll: payload });
  } catch (error) {
    next(error);
  }
}

export async function votePoll(req, res, next) {
  try {
    const { pollId } = req.params;
    const { optionIndex } = req.body || {};

    if (!mongoose.isValidObjectId(pollId)) {
      return res.status(400).json({ message: "Invalid poll ID." });
    }

    const poll = await Poll.findById(pollId);
    if (!poll) {
      return res.status(404).json({ message: "Poll not found." });
    }

    if (poll.closesAt && new Date(poll.closesAt).getTime() <= Date.now()) {
      return res.status(400).json({ message: "This poll has already closed." });
    }

    const idx = Number(optionIndex);
    if (!Number.isInteger(idx) || idx < 0 || idx >= poll.options.length) {
      return res.status(400).json({ message: "Invalid poll option." });
    }

    const userId = req.student._id;
    const userStr = String(userId);

    for (const opt of poll.options) {
      opt.votes = opt.votes.filter((v) => String(v) !== userStr);
    }
    poll.options[idx].votes.push(userId);

    await poll.save();
    const payload = poll.toClientJSON(userId);
    emitPollEvent(req, poll.channel, "poll:updated", payload);

    res.json({ poll: payload });
  } catch (error) {
    next(error);
  }
}

export async function deletePoll(req, res, next) {
  try {
    const { pollId } = req.params;
    if (!mongoose.isValidObjectId(pollId)) {
      return res.status(400).json({ message: "Invalid poll ID." });
    }

    const isAdmin = req.student.role === "admin";
    const query = isAdmin ? { _id: pollId } : { _id: pollId, author: req.student._id };
    const poll = await Poll.findOneAndDelete(query);

    if (!poll) {
      const exists = await Poll.exists({ _id: pollId });
      return res.status(exists ? 403 : 404).json({
        message: exists ? "You can only delete your own polls." : "Poll not found.",
      });
    }

    emitPollEvent(req, poll.channel, "poll:deleted", { pollId: String(poll._id), channel: poll.channel });
    res.json({ message: "Poll deleted.", pollId: String(poll._id) });
  } catch (error) {
    next(error);
  }
}
