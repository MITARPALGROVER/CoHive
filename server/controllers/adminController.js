import mongoose from "mongoose";
import Student from "../models/Student.js";
import ClassModel from "../models/Class.js";
import Subject from "../models/Subject.js";
import Channel from "../models/Channel.js";
import Message from "../models/Message.js";
import Post from "../models/Post.js";
import Poll from "../models/Poll.js";

export async function getStats(req, res, next) {
  try {
    const [
      studentsCount,
      teachersCount,
      pendingTeachersCount,
      classesCount,
      subjectsCount,
      channelsCount,
      messagesCount,
      postsCount,
      pollsCount,
    ] = await Promise.all([
      Student.countDocuments({ role: "student" }),
      Student.countDocuments({ role: "teacher", isVerified: true }),
      Student.countDocuments({ role: "teacher", isVerified: false }),
      ClassModel.countDocuments(),
      Subject.countDocuments(),
      Channel.countDocuments(),
      Message.countDocuments(),
      Post.countDocuments(),
      Poll.countDocuments(),
    ]);

    res.json({
      stats: {
        students: studentsCount,
        teachers: teachersCount,
        pendingTeachers: pendingTeachersCount,
        classes: classesCount,
        subjects: subjectsCount,
        channels: channelsCount,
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
    const filter = { role: "student" };

    // Teachers only see students from classes assigned to them
    if (req.student.role === "teacher") {
      const assignedIds = req.student.assignedClassRefs || [];
      if (assignedIds.length === 0) {
        return res.json({ students: [] });
      }
      filter.classRef = { $in: assignedIds };
    }

    const students = await Student.find(filter)
      .populate("classRef", "name code")
      .sort({ group: 1, name: 1 })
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
      .sort({ isVerified: 1, createdAt: -1 })
      .lean();

    res.json({
      teachers: teachers.map((t) => ({
        _id: String(t._id),
        name: t.name,
        rollNumber: t.rollNumber,
        email: t.email,
        anonymousName: t.anonymousName,
        isVerified: t.isVerified !== false,
        assignedClassRefs: t.assignedClassRefs || [],
        subjectRefs: t.subjectRefs || [],
        assignedChannelSlugs: t.assignedChannelSlugs || [],
        isActive: t.isActive,
        createdAt: t.createdAt,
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

export async function listAllGroups(req, res, next) {
  try {
    const [channels, classes, subjects] = await Promise.all([
      Channel.find().sort({ kind: 1, classCode: 1, subjectCode: 1 }).lean(),
      ClassModel.find().sort({ code: 1 }).lean(),
      Subject.find().sort({ code: 1 }).lean(),
    ]);
    res.json({ channels, classes, subjects });
  } catch (error) {
    next(error);
  }
}

export async function verifyTeacher(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid teacher ID." });
    }

    const isVerified = req.body?.isVerified !== false;
    const teacher = await Student.findOneAndUpdate(
      { _id: id, role: "teacher" },
      { $set: { isVerified } },
      { returnDocument: "after" }
    );

    if (!teacher) {
      return res.status(404).json({ message: "Teacher not found." });
    }

    res.json({ teacher: teacher.toPublicJSON() });
  } catch (error) {
    next(error);
  }
}

export async function deleteTeacher(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid teacher ID." });
    }

    const teacher = await Student.findOneAndDelete({ _id: id, role: "teacher" });
    if (!teacher) {
      return res.status(404).json({ message: "Teacher not found." });
    }

    await Channel.updateMany({ teacherRefs: teacher._id }, { $pull: { teacherRefs: teacher._id } });
    res.json({ message: "Teacher removed.", id: String(teacher._id) });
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

export async function assignTeacherChannels(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid teacher ID." });
    }

    const rawSlugs = Array.isArray(req.body?.channelSlugs) ? req.body.channelSlugs : [];
    const cleanSlugs = [
      ...new Set(rawSlugs.map((s) => (typeof s === "string" ? s.trim().toLowerCase() : "")).filter(Boolean)),
    ];

    const matchedChannels = await Channel.find({
      slug: { $in: cleanSlugs },
      kind: "subject",
    }).lean();

    const validSlugs = matchedChannels.map((c) => c.slug);
    const classIdSet = new Set();
    const subjectIdSet = new Set();

    for (const ch of matchedChannels) {
      for (const cid of ch.classRefs || []) classIdSet.add(String(cid));
      if (ch.subjectRef) subjectIdSet.add(String(ch.subjectRef));
    }

    const teacher = await Student.findOneAndUpdate(
      { _id: id, role: "teacher" },
      {
        $set: {
          isVerified: true,
          assignedChannelSlugs: validSlugs,
          assignedClassRefs: [...classIdSet],
          subjectRefs: [...subjectIdSet],
        },
      },
      { returnDocument: "after" }
    )
      .populate("assignedClassRefs", "name code")
      .populate("subjectRefs", "code name");

    if (!teacher) {
      return res.status(404).json({ message: "Teacher not found." });
    }

    // Sync Channel.teacherRefs
    await Channel.updateMany({ teacherRefs: teacher._id }, { $pull: { teacherRefs: teacher._id } });
    if (validSlugs.length > 0) {
      await Channel.updateMany(
        { slug: { $in: validSlugs } },
        { $addToSet: { teacherRefs: teacher._id } }
      );
    }

    res.json({ teacher: teacher.toPublicJSON() });
  } catch (error) {
    next(error);
  }
}
