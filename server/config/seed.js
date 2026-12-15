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
import DMThread from "../models/DMThread.js";
import DMMessage from "../models/DMMessage.js";
import { normalizeAlias } from "../utils/alias.js";

const CLASS_CODES = ["G22", "G23", "G24", "G25", "G26"];

const SUBJECT_DEFS = [
  { code: "CSE2301", name: "Linux Administration" },
  { code: "CSE0203", name: "Data Structures & Algorithms" },
  { code: "CSE2303", name: "Discrete Structures" },
  { code: "CSE2304", name: "Backend Engineering-I" },
];

async function seed() {
  await connectDB();

  await Promise.all([
    DMMessage.deleteMany({}),
    DMThread.deleteMany({}),
    Message.deleteMany({}),
    Post.deleteMany({}),
    Poll.deleteMany({}),
    Channel.deleteMany({}),
    Subject.deleteMany({}),
    ClassModel.deleteMany({}),
    Student.deleteMany({}),
  ]);
  console.log("Cleared existing data...");

  const classes = await ClassModel.create(
    CLASS_CODES.map((code) => ({
      name: `${code} (CSE-24 Sem-4)`,
      code,
      department: "CSE",
      semester: 4,
    }))
  );
  const classMap = Object.fromEntries(classes.map((c) => [c.code, c]));

  const subjects = await Subject.create(
    SUBJECT_DEFS.map((s) => ({
      code: s.code,
      name: s.name,
      classRefs: classes.map((c) => c._id),
    }))
  );
  console.log("Classes (G22-G26) & Subjects created...");

  const globalChannels = [
    { slug: "general", name: "General", description: "Anything on your mind", kind: "global" },
    { slug: "feedback", name: "Feedback", description: "Course & campus suggestions", kind: "global" },
    { slug: "complaints", name: "Complaints", description: "Raise campus concerns", kind: "global" },
    { slug: "events", name: "Events", description: "What's happening around campus", kind: "global" },
  ];

  // Create class + subject specific channels (e.g., g22-cse2301)
  const subjectChannels = [];
  for (const cls of classes) {
    for (const subj of subjects) {
      subjectChannels.push({
        slug: `${cls.code.toLowerCase()}-${subj.code.toLowerCase()}`,
        name: `${cls.code} · ${subj.code} · ${subj.name}`,
        description: `${cls.code} discussion room for ${subj.name}`,
        kind: "subject",
        classCode: cls.code,
        subjectCode: subj.code,
        subjectRef: subj._id,
        classRefs: [cls._id],
        teacherRefs: [],
      });
    }
  }

  await Channel.create([...globalChannels, ...subjectChannels]);
  console.log("Global & Class-Subject channels created...");

  const rounds = Number(process.env.BCRYPT_ROUNDS) || 10;

  const teacherAssignedSlugs = [
    "g22-cse2301",
    "g22-cse0203",
    "g23-cse2301",
    "g23-cse0203",
  ];

  const teacher = await Student.create({
    name: "Dr. Rajesh Kumar",
    rollNumber: "TCH001",
    email: "rajesh.kumar@chitkara.edu.in",
    passwordHash: await bcrypt.hash("teacher@123", rounds),
    group: "Faculty",
    anonymousName: "Prof_Kumar",
    anonymousNameKey: normalizeAlias("Prof_Kumar"),
    role: "teacher",
    isVerified: true,
    subjectRefs: [subjects[0]._id, subjects[1]._id],
    assignedClassRefs: [classMap.G22._id, classMap.G23._id],
    assignedChannelSlugs: teacherAssignedSlugs,
  });

  await Channel.updateMany(
    { slug: { $in: teacherAssignedSlugs } },
    { $addToSet: { teacherRefs: teacher._id } }
  );

  await Student.create({
    name: "Prof. Meera Nair",
    rollNumber: "TCH002",
    email: "meera.nair@chitkara.edu.in",
    passwordHash: await bcrypt.hash("teacher@123", rounds),
    group: "Faculty",
    anonymousName: "Prof_Meera",
    anonymousNameKey: normalizeAlias("Prof_Meera"),
    role: "teacher",
    isVerified: false,
  });
  console.log("Teachers created (TCH001 verified, TCH002 pending)...");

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
    isVerified: true,
  });

  const [satyam, ananya] = await Student.create([
    {
      name: "Satyam Godara",
      rollNumber: "2410991517",
      email: "satyam1517.becse24@chitkara.edu.in",
      passwordHash: await bcrypt.hash("2410991517", rounds),
      group: "G22",
      anonymousName: "Student_1517",
      anonymousNameKey: normalizeAlias("Student_1517"),
      role: "student",
      isVerified: true,
      classRef: classMap.G22._id,
      subjectRefs: subjects.map((s) => s._id),
    },
    {
      name: "Ananya Joshi",
      rollNumber: "2410992001",
      email: "ananya2001.becse24@chitkara.edu.in",
      passwordHash: await bcrypt.hash("2410992001", rounds),
      group: "G23",
      anonymousName: "Student_2001",
      anonymousNameKey: normalizeAlias("Student_2001"),
      role: "student",
      isVerified: true,
      classRef: classMap.G23._id,
      subjectRefs: subjects.map((s) => s._id),
    },
  ]);
  console.log("Students created...");

  await Message.create([
    {
      author: satyam._id,
      anonymousName: satyam.anonymousName,
      authorRole: "student",
      channel: "general",
      content: "Hey everyone! Glad to have anonymous campus chat & class rooms here.",
    },
    {
      author: teacher._id,
      anonymousName: teacher.anonymousName,
      authorRole: "teacher",
      channel: "g22-cse0203",
      type: "announcement",
      announcementMeta: { title: "G22 DSA Lab Update", priority: "important" },
      content: "Welcome G22! Post your Red-Black Tree & Graph doubts in this room.",
    },
    {
      author: satyam._id,
      anonymousName: satyam.anonymousName,
      authorRole: "student",
      channel: "g22-cse0203",
      content: "Thank you sir! Will we cover Dijkstra shortest path in Friday's lab?",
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
  ]);

  await Poll.create({
    author: teacher._id,
    anonymousName: teacher.anonymousName,
    authorRole: "teacher",
    channel: "g22-cse0203",
    question: "Preferred slot for the G22 extra DSA doubt-clearing session?",
    options: [
      { text: "Friday 4:30 PM – 5:30 PM", votes: [satyam._id] },
      { text: "Saturday 10:00 AM – 11:00 AM", votes: [] },
      { text: "Async recorded walkthrough", votes: [] },
    ],
  });

  console.log("\n✅ Seed complete!");
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("Login credentials:");
  console.log("  Student (G22) -> rollNo: 2410991517  password: 2410991517");
  console.log("  Student (G23) -> rollNo: 2410992001  password: 2410992001");
  console.log("  Teacher (Ver) -> rollNo: TCH001      password: teacher@123");
  console.log("  Teacher (Pen) -> rollNo: TCH002      password: teacher@123");
  console.log(`  Admin         -> rollNo: ${adminRoll}    password: ${adminPassword}`);
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");

  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
