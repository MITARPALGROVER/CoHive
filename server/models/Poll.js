import mongoose from "mongoose";

const pollOptionSchema = new mongoose.Schema(
  {
    text: { type: String, required: true, trim: true, maxlength: 160 },
    votes: [{ type: mongoose.Schema.Types.ObjectId, ref: "Student" }],
  },
  { _id: true }
);

const pollSchema = new mongoose.Schema(
  {
    author: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true },
    anonymousName: { type: String, required: true, maxlength: 24 },
    authorRole: { type: String, default: "teacher" },
    channel: { type: String, required: true, trim: true, lowercase: true, index: true },
    question: { type: String, required: true, trim: true, minlength: 3, maxlength: 300 },
    options: {
      type: [pollOptionSchema],
      validate: [(arr) => arr.length >= 2 && arr.length <= 8, "A poll must have between 2 and 8 options."],
    },
    closesAt: { type: Date, default: null },
  },
  { timestamps: true }
);

pollSchema.index({ channel: 1, createdAt: -1 });

pollSchema.methods.toClientJSON = function toClientJSON(viewerId) {
  const viewerStr = viewerId ? String(viewerId) : null;
  let userOptionIndex = null;
  let totalVotes = 0;

  const options = (this.options || []).map((opt, idx) => {
    const voters = (opt.votes || []).map((v) => String(v));
    totalVotes += voters.length;
    if (viewerStr && voters.includes(viewerStr)) {
      userOptionIndex = idx;
    }
    return {
      _id: String(opt._id),
      text: opt.text,
      votesCount: voters.length,
    };
  });

  const isClosed = this.closesAt ? new Date(this.closesAt).getTime() <= Date.now() : false;

  return {
    _id: String(this._id),
    authorId: String(this.author?._id || this.author),
    anonymousName: this.anonymousName,
    authorRole: this.authorRole || "teacher",
    channel: this.channel,
    question: this.question,
    options,
    totalVotes,
    userOptionIndex,
    closesAt: this.closesAt,
    isClosed,
    createdAt: this.createdAt,
  };
};

export default mongoose.model("Poll", pollSchema);
