import mongoose from "mongoose";

const channelSchema = new mongoose.Schema(
  {
    slug: { type: String, required: true, trim: true, lowercase: true, maxlength: 60 },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    description: { type: String, trim: true, default: "", maxlength: 200 },
    kind: { type: String, enum: ["global", "subject"], default: "global" },
    subjectRef: { type: mongoose.Schema.Types.ObjectId, ref: "Subject", default: null },
    classRefs: [{ type: mongoose.Schema.Types.ObjectId, ref: "Class" }],
  },
  { timestamps: true }
);

channelSchema.index({ slug: 1 }, { unique: true });

export default mongoose.model("Channel", channelSchema);
