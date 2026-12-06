import mongoose from "mongoose";
import Student from "../models/Student.js";
import ClassModel from "../models/Class.js";
import Subject from "../models/Subject.js";
import Message from "../models/Message.js";
import Post from "../models/Post.js";
import Poll from "../models/Poll.js";

export async function getStats(req, res, next) {
  try {
    const [studentsCount, teachersCount, classesCount, subjectsCount, messagesCount, postsCount, pollsCount] =
      await Promise.all([
        Student.countDocuments({ role: "student" }),
        Student.countDocuments({ role: "teacher" }),
        ClassModel.countDocuments(),
        Subject.countDocuments(),
        Message.countDocuments(),
        Post.countDocuments(),
        Poll.countDocuments(),
      ]);

    res.json({
      stats: {
        students: studentsCount,
        teachers: teachersCount,
        classes: classesCount,
        subjects: subjectsCount,
        messages: messagesCount,
        posts: postsCount,
        polls: pollsCount,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function listStudents(req, res, next) {
  try {
    const students = await Student.find({ role: "student" })
      .populate("classRef", "name code")
      .sort({ createdAt: -1 })
      .lean();

    res.json({
      students: students.map((s) => ({
        _id: String(s._id),
        name: s.name,
        rollNumber: s.rollNumber,
        email: s.email,
        group: s.group,
        anonymousName: s.anonymousName,
        classRef: s.classRef,
        isActive: s.isActive,
        createdAt: s.createdAt,
      })),
    });
  } catch (error) {
    next(error);
  }
}

export async function listTeachers(req, res, next) {
  try {
    const teachers = await Student.find({ role: "teacher" })
      .populate("assignedClassRefs", "name code")
      .populate("subjectRefs", "code name")
      .sort({ createdAt: -1 })
      .lean();

    res.json({
      teachers: teachers.map((t) => ({
        _id: String(t._id),
        name: t.name,
        rollNumber: t.rollNumber,
        email: t.email,
        anonymousName: t.anonymousName,
        assignedClassRefs: t.assignedClassRefs || [],
        subjectRefs: t.subjectRefs || [],
        isActive: t.isActive,
      })),
    });
  } catch (error) {
    next(error);
  }
}

export async function listClasses(req, res, next) {
  try {
    const classes = await ClassModel.find().sort({ code: 1 }).lean();
    res.json({ classes });
  } catch (error) {
    next(error);
  }
}

export async function updateStudent(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid student ID." });
    }

    const { classId, realName, email, isActive } = req.body || {};
    const updates = {};

    if (typeof realName === "string" && realName.trim().length >= 2) {
      updates.name = realName.trim();
    }
    if (typeof email === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      updates.email = email.trim().toLowerCase();
    }
    if (typeof isActive === "boolean") {
      updates.isActive = isActive;
    }
    if (classId && mongoose.isValidObjectId(classId)) {
      const cls = await ClassModel.findById(classId).lean();
      if (cls) {
        updates.classRef = cls._id;
        updates.group = cls.code;
        const subjects = await Subject.find({ classRefs: cls._id }).select("_id").lean();
        updates.subjectRefs = subjects.map((s) => s._id);
      }
    }

    const updated = await Student.findOneAndUpdate(
      { _id: id, role: "student" },
      { $set: updates },
      { returnDocument: "after" }
    ).populate("classRef", "name code");

    if (!updated) {
      return res.status(404).json({ message: "Student not found." });
    }

    res.json({ student: updated.toPublicJSON() });
  } catch (error) {
    next(error);
  }
}

export async function deleteStudent(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid student ID." });
    }

    const deleted = await Student.findOneAndDelete({ _id: id, role: "student" });
    if (!deleted) {
      return res.status(404).json({ message: "Student not found." });
    }

    res.json({ message: "Student removed.", id: String(deleted._id) });
  } catch (error) {
    next(error);
  }
}

export async function assignTeacherClasses(req, res, next) {
  try {
    const { id } = req.params;
    const { classIds } = req.body || {};

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid teacher ID." });
    }

    const validClassIds = Array.isArray(classIds)
      ? classIds.filter((cid) => mongoose.isValidObjectId(cid))
      : [];

    const teacher = await Student.findOneAndUpdate(
      { _id: id, role: "teacher" },
      { $set: { assignedClassRefs: validClassIds } },
      { returnDocument: "after" }
    ).populate("assignedClassRefs", "name code");

    if (!teacher) {
      return res.status(404).json({ message: "Teacher not found." });
    }

    res.json({ teacher: teacher.toPublicJSON() });
  } catch (error) {
    next(error);
  }
}
