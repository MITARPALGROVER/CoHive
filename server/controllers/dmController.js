import mongoose from "mongoose";
import Student from "../models/Student.js";
import DMThread from "../models/DMThread.js";
import DMMessage from "../models/DMMessage.js";

function formatThread(thread, viewerRole) {
  const stu = thread.student;
  const tch = thread.teacher;
  return {
    _id: String(thread._id),
    status: thread.status,
    requestMessage: thread.requestMessage || "",
    lastMessageAt: thread.lastMessageAt,
    createdAt: thread.createdAt,
    student: stu
      ? {
          _id: String(stu._id),
          anonymousName: stu.anonymousName,
          group: stu.group,
          // Preserve student anonymity in DMs unless viewer is admin
          ...(viewerRole === "admin" ? { name: stu.name, rollNumber: stu.rollNumber } : {}),
        }
      : null,
    teacher: tch
      ? {
          _id: String(tch._id),
          name: tch.name,
          anonymousName: tch.anonymousName,
          assignedChannelSlugs: tch.assignedChannelSlugs || [],
        }
      : null,
  };
}

export async function listVerifiedTeachers(req, res, next) {
  try {
    const teachers = await Student.find({ role: "teacher", isVerified: true, isActive: true })
      .select("name anonymousName assignedChannelSlugs")
      .sort({ name: 1 })
      .lean();

    res.json({
      teachers: teachers.map((t) => ({
        _id: String(t._id),
        name: t.name,
        anonymousName: t.anonymousName,
        assignedChannelSlugs: t.assignedChannelSlugs || [],
      })),
    });
  } catch (error) {
    next(error);
  }
}

export async function listThreads(req, res, next) {
  try {
    const userId = req.student._id;
    const role = req.student.role;

    const filter =
      role === "teacher"
        ? { teacher: userId }
        : role === "admin"
        ? {}
        : { student: userId };

    const threads = await DMThread.find(filter)
      .populate("student", "name rollNumber anonymousName group")
      .populate("teacher", "name anonymousName assignedChannelSlugs")
      .sort({ lastMessageAt: -1 })
      .lean();

    res.json({ threads: threads.map((t) => formatThread(t, role)) });
  } catch (error) {
    next(error);
  }
}

export async function requestDM(req, res, next) {
  try {
    if (req.student.role !== "student") {
      return res.status(403).json({ message: "Only students can send DM requests to teachers." });
    }

    const { teacherId, requestMessage } = req.body || {};
    if (!mongoose.isValidObjectId(teacherId)) {
      return res.status(400).json({ message: "Please select a valid teacher." });
    }

    const teacher = await Student.findOne({
      _id: teacherId,
      role: "teacher",
      isVerified: true,
      isActive: true,
    }).lean();

    if (!teacher) {
      return res.status(404).json({ message: "Verified teacher not found." });
    }

    const cleanNote = typeof requestMessage === "string" ? requestMessage.trim().slice(0, 500) : "";

    let thread = await DMThread.findOne({ student: req.student._id, teacher: teacher._id });
    if (thread) {
      if (thread.status === "rejected") {
        thread.status = "pending";
        thread.requestMessage = cleanNote;
        thread.lastMessageAt = new Date();
        await thread.save();
      }
    } else {
      thread = await DMThread.create({
        student: req.student._id,
        teacher: teacher._id,
        status: "pending",
        requestMessage: cleanNote,
      });
    }

    const populated = await DMThread.findById(thread._id)
      .populate("student", "name rollNumber anonymousName group")
      .populate("teacher", "name anonymousName assignedChannelSlugs")
      .lean();

    const formatted = formatThread(populated, req.student.role);
    const io = req.app.get("io");
    if (io) {
      io.to(`user:${String(teacher._id)}`).emit("dm:request", formatThread(populated, "teacher"));
    }

    res.status(201).json({ thread: formatted });
  } catch (error) {
    next(error);
  }
}

export async function respondToDMRequest(req, res, next) {
  try {
    const { threadId } = req.params;
    const { action } = req.body || {};

    if (!mongoose.isValidObjectId(threadId)) {
      return res.status(400).json({ message: "Invalid DM thread ID." });
    }
    if (!["approve", "reject"].includes(action)) {
      return res.status(400).json({ message: "Action must be 'approve' or 'reject'." });
    }

    const thread = await DMThread.findById(threadId);
    if (!thread) {
      return res.status(404).json({ message: "DM request not found." });
    }

    if (String(thread.teacher) !== String(req.student._id) && req.student.role !== "admin") {
      return res.status(403).json({ message: "Only the requested teacher can respond." });
    }

    thread.status = action === "approve" ? "approved" : "rejected";
    thread.respondedAt = new Date();
    thread.lastMessageAt = new Date();
    await thread.save();

    const populated = await DMThread.findById(thread._id)
      .populate("student", "name rollNumber anonymousName group")
      .populate("teacher", "name anonymousName assignedChannelSlugs")
      .lean();

    const io = req.app.get("io");
    if (io) {
      io.to(`user:${String(thread.student)}`).emit("dm:status", formatThread(populated, "student"));
      io.to(`dm:${String(thread._id)}`).emit("dm:status", formatThread(populated, "student"));
    }

    res.json({ thread: formatThread(populated, req.student.role) });
  } catch (error) {
    next(error);
  }
}

export async function listDMMessages(req, res, next) {
  try {
    const { threadId } = req.params;
    if (!mongoose.isValidObjectId(threadId)) {
      return res.status(400).json({ message: "Invalid DM thread ID." });
    }

    const thread = await DMThread.findById(threadId).lean();
    if (!thread) {
      return res.status(404).json({ message: "DM thread not found." });
    }

    const userIdStr = String(req.student._id);
    const isParticipant =
      String(thread.student) === userIdStr ||
      String(thread.teacher) === userIdStr ||
      req.student.role === "admin";

    if (!isParticipant) {
      return res.status(403).json({ message: "Access denied." });
    }

    const messages = await DMMessage.find({ thread: threadId }).sort({ createdAt: 1 }).limit(200).lean();
    res.json({
      messages: messages.map((m) => ({
        _id: String(m._id),
        threadId: String(m.thread),
        senderId: String(m.sender),
        senderRole: m.senderRole,
        senderAlias: m.senderAlias,
        content: m.content,
        createdAt: m.createdAt,
      })),
    });
  } catch (error) {
    next(error);
  }
}

export async function sendDMMessage(req, res, next) {
  try {
    const { threadId } = req.params;
    const cleanContent = typeof req.body?.content === "string" ? req.body.content.trim() : "";

    if (!mongoose.isValidObjectId(threadId)) {
      return res.status(400).json({ message: "Invalid DM thread ID." });
    }
    if (!cleanContent || cleanContent.length > 2000) {
      return res.status(400).json({ message: "Message must contain 1–2000 characters." });
    }

    const thread = await DMThread.findById(threadId);
    if (!thread) {
      return res.status(404).json({ message: "DM thread not found." });
    }

    const userIdStr = String(req.student._id);
    const isParticipant = String(thread.student) === userIdStr || String(thread.teacher) === userIdStr;
    if (!isParticipant) {
      return res.status(403).json({ message: "Access denied." });
    }

    if (thread.status !== "approved") {
      return res.status(403).json({ message: "DM request must be approved by the teacher before messaging." });
    }

    const senderAlias =
      req.student.role === "teacher" ? req.student.name : req.student.anonymousName;

    const msg = await DMMessage.create({
      thread: thread._id,
      sender: req.student._id,
      senderRole: req.student.role,
      senderAlias,
      content: cleanContent,
    });

    thread.lastMessageAt = new Date();
    await thread.save();

    const payload = {
      _id: String(msg._id),
      threadId: String(thread._id),
      senderId: String(msg.sender),
      senderRole: msg.senderRole,
      senderAlias: msg.senderAlias,
      content: msg.content,
      createdAt: msg.createdAt,
    };

    const io = req.app.get("io");
    if (io) {
      io.to(`dm:${String(thread._id)}`).emit("dm:new", payload);
      const otherId =
        String(thread.student) === userIdStr ? String(thread.teacher) : String(thread.student);
      io.to(`user:${otherId}`).emit("dm:new", payload);
    }

    res.status(201).json({ message: payload });
  } catch (error) {
    next(error);
  }
}
