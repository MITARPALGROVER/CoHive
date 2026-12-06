import "dotenv/config";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import connectDB from "./db.js";
import Student from "../models/Student.js";
import ClassModel from "../models/Class.js";
import Subject from "../models/Subject.js";
import Channel from "../models/Channel.js";
import Message from "../models/Message.js";
import Post from "../models/Post.js";
import Poll from "../models/Poll.js";
import { normalizeAlias } from "../utils/alias.js";

async function seed() {
  await connectDB();

  await Promise.all([
    Message.deleteMany({}),
    Post.deleteMany({}),
    Poll.deleteMany({}),
    Channel.deleteMany({}),
    Subject.deleteMany({}),
    ClassModel.deleteMany({}),
    Student.deleteMany({}),
  ]);
  console.log("Cleared existing data...");

  const [g19, g20] = await ClassModel.create([
    { name: "G-19 (CSE-24 Sem-4)", code: "G-19", department: "CSE", semester: 4 },
    { name: "G-20 (CSE-24 Sem-4)", code: "G-20", department: "CSE", semester: 4 },
  ]);

  const subjects = await Subject.create([
    { code: "CSE2301", name: "Linux Administration", classRefs: [g19._id, g20._id] },
    { code: "CSE0203", name: "Data Structures & Algorithms", classRefs: [g19._id, g20._id] },
    { code: "CSE2303", name: "Discrete Structures", classRefs: [g19._id] },
    { code: "CSE2304", name: "Backend Engineering-I", classRefs: [g19._id, g20._id] },
  ]);
  console.log("Subjects created...");

  const globalChannels = [
    { slug: "general", name: "General", description: "Anything on your mind", kind: "global" },
    { slug: "feedback", name: "Feedback", description: "Course & campus suggestions", kind: "global" },
    { slug: "complaints", name: "Complaints", description: "Raise campus concerns", kind: "global" },
    { slug: "events", name: "Events", description: "What's happening around campus", kind: "global" },
  ];

  const subjectChannels = subjects.map((subj) => ({
    slug: subj.code.toLowerCase(),
    name: `${subj.code} · ${subj.name}`,
    description: `Anonymous discussion room for ${subj.name}`,
    kind: "subject",
    subjectRef: subj._id,
    classRefs: subj.classRefs,
  }));

  await Channel.create([...globalChannels, ...subjectChannels]);
  console.log("Channels created...");

  const rounds = Number(process.env.BCRYPT_ROUNDS) || 10;

  const teacher = await Student.create({
    name: "Dr. Rajesh Kumar",
    rollNumber: "TCH001",
    email: "rajesh.kumar@chitkara.edu.in",
    passwordHash: await bcrypt.hash("teacher@123", rounds),
    group: "Faculty",
    anonymousName: "Prof_Kumar",
    anonymousNameKey: normalizeAlias("Prof_Kumar"),
    role: "teacher",
    subjectRefs: [subjects[0]._id, subjects[1]._id],
    assignedClassRefs: [g19._id, g20._id],
  });

  await Subject.updateMany(
    { _id: { $in: [subjects[0]._id, subjects[1]._id] } },
    { $set: { teacherRef: teacher._id } }
  );
  console.log("Teachers created...");

  const adminRoll = process.env.ADMIN_ROLL || "ADMIN001";
  const adminPassword = process.env.ADMIN_PASSWORD || "admin@voxcampus";

  await Student.create({
    name: "Campus Administrator",
    rollNumber: adminRoll,
    email: "admin@cohive.edu",
    passwordHash: await bcrypt.hash(adminPassword, rounds),
    group: "Admin",
    anonymousName: "CampusAdmin",
    anonymousNameKey: normalizeAlias("CampusAdmin"),
    role: "admin",
  });

  const [satyam, ananya] = await Student.create([
    {
      name: "Satyam Godara",
      rollNumber: "2410991517",
      email: "satyam1517.becse24@chitkara.edu.in",
      passwordHash: await bcrypt.hash("2410991517", rounds),
      group: "G-19",
      anonymousName: "Student_1517",
      anonymousNameKey: normalizeAlias("Student_1517"),
      role: "student",
      classRef: g19._id,
      subjectRefs: subjects.map((s) => s._id),
    },
    {
      name: "Ananya Joshi",
      rollNumber: "2410992001",
      email: "ananya2001.becse24@chitkara.edu.in",
      passwordHash: await bcrypt.hash("2410992001", rounds),
      group: "G-20",
      anonymousName: "Student_2001",
      anonymousNameKey: normalizeAlias("Student_2001"),
      role: "student",
      classRef: g20._id,
      subjectRefs: [subjects[0]._id, subjects[1]._id, subjects[3]._id],
    },
  ]);
  console.log("Students created...");

  await Message.create([
    {
      author: teacher._id,
      anonymousName: teacher.anonymousName,
      authorRole: "teacher",
      channel: "general",
      type: "announcement",
      announcementMeta: { title: "Welcome to CoHive Campus", priority: "important" },
      content: "Welcome everyone! Use subject rooms for course doubts and #feedback for constructive suggestions.",
    },
    {
      author: satyam._id,
      anonymousName: satyam.anonymousName,
      authorRole: "student",
      channel: "general",
      content: "Hey! Excited to have real-time anonymous discussions here.",
    },
    {
      author: ananya._id,
      anonymousName: ananya.anonymousName,
      authorRole: "student",
      channel: "cse0203",
      content: "Anyone have good notes on Red-Black Trees vs AVL Trees for the quiz?",
    },
  ]);

  await Post.create([
    {
      author: satyam._id,
      anonymousName: satyam.anonymousName,
      authorRole: "student",
      channel: "feedback",
      title: "Extend library hours during end-sem weeks",
      content: "Keeping the central library open until 11 PM during exam weeks would really help hostellers and day scholars.",
      upvotes: [satyam._id, ananya._id],
      comments: [
        {
          author: ananya._id,
          anonymousName: ananya.anonymousName,
          authorRole: "student",
          content: "+1! Even just the reading hall floor would be a huge help.",
        },
      ],
    },
    {
      author: ananya._id,
      anonymousName: ananya.anonymousName,
      authorRole: "student",
      channel: "general",
      title: "Weekend DSA Peer Practice Session",
      content: "Thinking of hosting an informal Saturday morning problem-solving session on Graphs & DP. Drop a comment if interested!",
      upvotes: [ananya._id],
    },
  ]);

  await Poll.create({
    author: teacher._id,
    anonymousName: teacher.anonymousName,
    authorRole: "teacher",
    channel: "cse0203",
    question: "Preferred slot for the extra DSA doubt-clearing session?",
    options: [
      { text: "Friday 4:30 PM – 5:30 PM", votes: [satyam._id] },
      { text: "Saturday 10:00 AM – 11:00 AM", votes: [ananya._id] },
      { text: "Async recorded walkthrough", votes: [] },
    ],
  });

  console.log("\n✅ Seed complete!");
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("Login credentials:");
  console.log("  Student  -> rollNo: 2410991517  password: 2410991517");
  console.log("  Student  -> rollNo: 2410992001  password: 2410992001");
  console.log("  Teacher  -> rollNo: TCH001      password: teacher@123");
  console.log(`  Admin    -> rollNo: ${adminRoll}    password: ${adminPassword}`);
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");

  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
