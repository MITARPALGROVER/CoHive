import mongoose from "mongoose";

const dmThreadSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true, index: true },
    teacher: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true, index: true },
    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
      index: true,
    },
    requestMessage: { type: String, trim: true, maxlength: 500, default: "" },
    respondedAt: { type: Date, default: null },
    lastMessageAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

dmThreadSchema.index({ student: 1, teacher: 1 }, { unique: true });

export default mongoose.model("DMThread", dmThreadSchema);
