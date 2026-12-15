import mongoose from "mongoose";

const dmMessageSchema = new mongoose.Schema(
  {
    thread: { type: mongoose.Schema.Types.ObjectId, ref: "DMThread", required: true, index: true },
    sender: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true },
    senderRole: { type: String, enum: ["student", "teacher", "moderator", "admin"], required: true },
    senderAlias: { type: String, required: true, maxlength: 80 },
    content: { type: String, required: true, trim: true, minlength: 1, maxlength: 2000 },
  },
  { timestamps: true }
);

dmMessageSchema.index({ thread: 1, createdAt: 1 });

export default mongoose.model("DMMessage", dmMessageSchema);
