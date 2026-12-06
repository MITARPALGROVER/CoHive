import mongoose from "mongoose";

const classSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 40 },
    code: { type: String, required: true, trim: true, uppercase: true, maxlength: 20 },
    department: { type: String, trim: true, default: "CSE", maxlength: 60 },
    semester: { type: Number, default: 4, min: 1, max: 12 },
  },
  { timestamps: true }
);

classSchema.index({ code: 1 }, { unique: true });

export default mongoose.model("Class", classSchema);
