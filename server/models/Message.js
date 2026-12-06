import mongoose from "mongoose";

export const GLOBAL_CHANNELS = ["general", "feedback", "complaints", "events"];

const reactionSchema = new mongoose.Schema(
  {
    emoji: { type: String, required: true, maxlength: 16 },
    users: [{ type: mongoose.Schema.Types.ObjectId, ref: "Student" }],
  },
  { _id: false }
);

const messageSchema = new mongoose.Schema(
  {
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Student",
      required: true,
      index: true,
    },
    anonymousName: {
      type: String,
      required: true,
      maxlength: 24,
    },
    authorRole: {
      type: String,
      enum: ["student", "teacher", "moderator", "admin"],
      default: "student",
    },
    channel: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 60,
      index: true,
    },
    type: {
      type: String,
      enum: ["message", "announcement"],
      default: "message",
    },
    announcementMeta: {
      title: { type: String, trim: true, maxlength: 140 },
      priority: { type: String, enum: ["normal", "important", "urgent"], default: "normal" },
    },
    replyTo: {
      messageId: { type: mongoose.Schema.Types.ObjectId, ref: "Message", default: null },
      anonymousName: { type: String, maxlength: 24, default: "" },
      content: { type: String, maxlength: 140, default: "" },
    },
    reactions: [reactionSchema],
    content: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 2000,
    },
  },
  { timestamps: true }
);

messageSchema.index({ channel: 1, createdAt: -1 });

messageSchema.methods.toClientJSON = function toClientJSON() {
  return {
    _id: String(this._id),
    authorId: this.author?._id ? String(this.author._id) : String(this.author),
    anonymousName: this.anonymousName,
    authorRole: this.authorRole || "student",
    channel: this.channel,
    type: this.type || "message",
    announcementMeta: this.announcementMeta?.title ? this.announcementMeta : undefined,
    replyTo: this.replyTo?.messageId
      ? {
          messageId: String(this.replyTo.messageId),
          anonymousName: this.replyTo.anonymousName,
          content: this.replyTo.content,
        }
      : undefined,
    reactions: (this.reactions || []).map((r) => ({
      emoji: r.emoji,
      count: (r.users || []).length,
      users: (r.users || []).map((u) => String(u)),
    })),
    content: this.content,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

export default mongoose.model("Message", messageSchema);
