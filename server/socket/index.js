import { Server } from "socket.io";
import jwt from "jsonwebtoken";
import Student from "../models/Student.js";
import { canUserAccessChannel } from "../utils/channelAccess.js";

const channelMembers = new Map(); // channel -> Set<userId>

function addMemberToChannel(channel, userId) {
  if (!channelMembers.has(channel)) {
    channelMembers.set(channel, new Set());
  }
  channelMembers.get(channel).add(userId);
  return channelMembers.get(channel).size;
}

function removeMemberFromChannel(channel, userId) {
  const members = channelMembers.get(channel);
  if (!members) return 0;
  members.delete(userId);
  if (members.size === 0) {
    channelMembers.delete(channel);
    return 0;
  }
  return members.size;
}

export function initSocket(httpServer, allowedOrigins) {
  const io = new Server(httpServer, {
    cors: {
      origin(origin, callback) {
        if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
        return callback(new Error("Origin is not allowed by CORS."));
      },
      methods: ["GET", "POST", "PATCH", "DELETE"],
      credentials: true,
    },
  });

  io.use(async (socket, next) => {
    try {
      const token =
        socket.handshake.auth?.token ||
        (socket.handshake.headers?.authorization || "").replace(/^Bearer\s+/i, "");

      if (!token) return next(new Error("Authentication required."));

      const payload = jwt.verify(token, process.env.JWT_SECRET);
      if (!payload?.sub) return next(new Error("Invalid token."));

      const student = await Student.findById(payload.sub).lean();
      if (!student || !student.isActive) return next(new Error("Account unavailable."));
      if (student.role === "teacher" && !student.isVerified) {
        return next(new Error("Teacher account pending admin verification."));
      }

      socket.user = student;
      socket.userId = String(student._id);
      next();
    } catch {
      next(new Error("Session expired."));
    }
  });

  io.on("connection", (socket) => {
    const userId = socket.userId;
    const joinedChannels = new Set();

    // Personal room for DM requests & approvals
    socket.join(`user:${userId}`);

    socket.on("channel:join", async (rawChannel) => {
      const channel = typeof rawChannel === "string" ? rawChannel.trim().toLowerCase() : "";
      if (!channel) return;

      const allowed = await canUserAccessChannel(socket.user, channel);
      if (!allowed) return;

      const room = `channel:${channel}`;
      socket.join(room);
      joinedChannels.add(channel);

      const onlineCount = addMemberToChannel(channel, userId);
      io.to(room).emit("channel:presence", { channel, onlineCount });
    });

    socket.on("channel:leave", (rawChannel) => {
      const channel = typeof rawChannel === "string" ? rawChannel.trim().toLowerCase() : "";
      if (!channel) return;

      const room = `channel:${channel}`;
      socket.leave(room);
      joinedChannels.delete(channel);

      const onlineCount = removeMemberFromChannel(channel, userId);
      io.to(room).emit("channel:presence", { channel, onlineCount });
    });

    socket.on("dm:join", (threadId) => {
      if (typeof threadId === "string" && threadId.trim()) {
        socket.join(`dm:${threadId.trim()}`);
      }
    });

    socket.on("dm:leave", (threadId) => {
      if (typeof threadId === "string" && threadId.trim()) {
        socket.leave(`dm:${threadId.trim()}`);
      }
    });

    socket.on("typing:start", ({ channel: rawChannel } = {}) => {
      const channel = typeof rawChannel === "string" ? rawChannel.trim().toLowerCase() : "";
      if (!channel || !joinedChannels.has(channel)) return;
      socket.to(`channel:${channel}`).emit("typing:update", {
        channel,
        userId,
        anonymousName: socket.user.anonymousName,
        isTyping: true,
      });
    });

    socket.on("typing:stop", ({ channel: rawChannel } = {}) => {
      const channel = typeof rawChannel === "string" ? rawChannel.trim().toLowerCase() : "";
      if (!channel || !joinedChannels.has(channel)) return;
      socket.to(`channel:${channel}`).emit("typing:update", {
        channel,
        userId,
        anonymousName: socket.user.anonymousName,
        isTyping: false,
      });
    });

    socket.on("disconnect", () => {
      for (const channel of joinedChannels) {
        const onlineCount = removeMemberFromChannel(channel, userId);
        io.to(`channel:${channel}`).emit("channel:presence", { channel, onlineCount });
        socket.to(`channel:${channel}`).emit("typing:update", {
          channel,
          userId,
          anonymousName: socket.user.anonymousName,
          isTyping: false,
        });
      }
      joinedChannels.clear();
    });
  });

  return io;
}
