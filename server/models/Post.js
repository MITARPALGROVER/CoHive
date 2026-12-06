import mongoose from "mongoose";

const commentSchema = new mongoose.Schema(
  {
    author: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true },
    anonymousName: { type: String, required: true, maxlength: 24 },
    authorRole: { type: String, default: "student" },
    content: { type: String, required: true, trim: true, minlength: 1, maxlength: 1000 },
  },
  { timestamps: true }
);

const postSchema = new mongoose.Schema(
  {
    author: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true, index: true },
    anonymousName: { type: String, required: true, maxlength: 24 },
    authorRole: { type: String, default: "student" },
    channel: { type: String, required: true, trim: true, lowercase: true, index: true },
    title: { type: String, trim: true, maxlength: 160, default: "" },
    content: { type: String, required: true, trim: true, minlength: 1, maxlength: 4000 },
    upvotes: [{ type: mongoose.Schema.Types.ObjectId, ref: "Student" }],
    downvotes: [{ type: mongoose.Schema.Types.ObjectId, ref: "Student" }],
    comments: [commentSchema],
  },
  { timestamps: true }
);

postSchema.index({ channel: 1, createdAt: -1 });

postSchema.methods.toClientJSON = function toClientJSON(viewerId) {
  const viewerStr = viewerId ? String(viewerId) : null;
  const upArr = (this.upvotes || []).map((id) => String(id));
  const downArr = (this.downvotes || []).map((id) => String(id));
  let userVote = null;
  if (viewerStr && upArr.includes(viewerStr)) userVote = "up";
  else if (viewerStr && downArr.includes(viewerStr)) userVote = "down";

  return {
    _id: String(this._id),
    authorId: String(this.author?._id || this.author),
    anonymousName: this.anonymousName,
    authorRole: this.authorRole || "student",
    channel: this.channel,
    title: this.title || "",
    content: this.content,
    upvotesCount: upArr.length,
    downvotesCount: downArr.length,
    score: upArr.length - downArr.length,
    userVote,
    comments: (this.comments || []).map((c) => ({
      _id: String(c._id),
      authorId: String(c.author?._id || c.author),
      anonymousName: c.anonymousName,
      authorRole: c.authorRole || "student",
      content: c.content,
      createdAt: c.createdAt,
    })),
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

export default mongoose.model("Post", postSchema);
