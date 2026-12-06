import mongoose from "mongoose";

const subjectSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, trim: true, uppercase: true, maxlength: 24 },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    classRefs: [{ type: mongoose.Schema.Types.ObjectId, ref: "Class" }],
    teacherRef: { type: mongoose.Schema.Types.ObjectId, ref: "Student", default: null },
  },
  { timestamps: true }
);

subjectSchema.index({ code: 1 }, { unique: true });

export default mongoose.model("Subject", subjectSchema);
