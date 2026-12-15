import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import Student from "../models/Student.js";
import ClassModel from "../models/Class.js";
import Subject from "../models/Subject.js";
import { makeAlias, normalizeAlias, isValidAlias } from "../utils/alias.js";

const VALID_CLASSES = ["G22", "G23", "G24", "G25", "G26"];

function signToken(student) {
  return jwt.sign(
    { sub: String(student._id), role: student.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || "7d", issuer: "cohive" }
  );
}

function sendAuthResponse(res, student, status = 200) {
  res.status(status).json({
    token: signToken(student),
    user: student.toPublicJSON(),
  });
}

function expectedStudentEmail(fullName, rollNumber) {
  const firstWord = (fullName || "").trim().split(/\s+/)[0].replace(/[^a-zA-Z]/g, "").toLowerCase();
  const cleanRoll = (rollNumber || "").trim().toLowerCase();
  const last4 = cleanRoll.slice(-4);
  if (!firstWord || last4.length < 4) return null;
  return `${firstWord}${last4}.becse24@chitkara.edu.in`;
}

export async function register(req, res) {
  const { name, rollNumber, email, password, group, anonymousName, role: rawRole } = req.body || {};
  const role = rawRole === "teacher" ? "teacher" : "student";

  const requiredFields = role === "student" ? [name, rollNumber, email, password, group] : [name, rollNumber, email, password];
  if (!requiredFields.every((value) => typeof value === "string" && value.trim())) {
    return res.status(400).json({
      message:
        role === "student"
          ? "Name, roll number, email, password, and class (G22–G26) are required."
          : "Name, faculty ID, email, and password are required.",
    });
  }

  if (name.trim().length < 2 || name.trim().length > 80) {
    return res.status(400).json({ message: "Name must be between 2 and 80 characters." });
  }
  if (rollNumber.trim().length > 40) {
    return res.status(400).json({ message: "Roll number / ID is too long." });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    return res.status(400).json({ message: "Enter a valid email address." });
  }
  if (password.length < 8 || password.length > 128) {
    return res.status(400).json({ message: "Password must be between 8 and 128 characters." });
  }
  if (anonymousName !== undefined && anonymousName !== null && anonymousName !== "") {
    if (typeof anonymousName !== "string" || !isValidAlias(anonymousName.trim())) {
      return res.status(400).json({
        message: "Anonymous name must be 3–24 characters: letters, numbers, underscores, or hyphens.",
      });
    }
  }

  const cleanEmail = email.trim().toLowerCase();
  const cleanRoll = rollNumber.trim().toUpperCase();
  let cleanGroup = "Faculty";

  if (role === "student") {
    cleanGroup = group.trim().toUpperCase();
    if (!VALID_CLASSES.includes(cleanGroup)) {
      return res.status(400).json({ message: "Please select a valid class from G22 to G26." });
    }

    const expected = expectedStudentEmail(name, cleanRoll);
    if (!expected || cleanEmail !== expected) {
      return res.status(400).json({
        message: expected
          ? `Student email must match ${expected} (first name + last 4 digits of roll number).`
          : "Enter your full name and at least 4-character roll number so your Chitkara email can be verified.",
      });
    }
  }

  const existing = await Student.findOne({
    $or: [{ email: cleanEmail }, { rollNumber: cleanRoll }],
  }).lean();

  if (existing) {
    return res.status(409).json({
      message:
        existing.email === cleanEmail
          ? "An account with this email already exists."
          : "This roll number / ID is already registered.",
    });
  }

  const passwordHash = await bcrypt.hash(password, Number(process.env.BCRYPT_ROUNDS) || 12);
  const requestedAlias =
    typeof anonymousName === "string" && anonymousName.trim() ? anonymousName.trim() : null;

  let matchedClass = null;
  let matchedSubjects = [];
  if (role === "student") {
    matchedClass = await ClassModel.findOne({ code: cleanGroup }).lean();
    matchedSubjects = matchedClass
      ? await Subject.find({ classRefs: matchedClass._id }).select("_id").lean()
      : [];
  }

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const alias = requestedAlias || makeAlias();
    const aliasKey = normalizeAlias(alias);

    try {
      const student = await Student.create({
        name: name.trim(),
        rollNumber: cleanRoll,
        email: cleanEmail,
        passwordHash,
        group: cleanGroup,
        anonymousName: alias,
        anonymousNameKey: aliasKey,
        role,
        isVerified: role !== "teacher",
        classRef: matchedClass?._id || null,
        subjectRefs: matchedSubjects.map((s) => s._id),
      });

      if (role === "teacher") {
        return res.status(201).json({
          pendingVerification: true,
          message:
            "Teacher registration submitted! An admin must verify your account and assign your classes before you can sign in.",
        });
      }

      return sendAuthResponse(res, student, 201);
    } catch (error) {
      if (error?.code === 11000) {
        const field = Object.keys(error.keyPattern || {})[0];
        if (field === "anonymousNameKey" && !requestedAlias) continue;
        if (field === "anonymousNameKey") {
          return res.status(409).json({
            message: "That anonymous name is already taken. Please choose another.",
          });
        }
      }
      throw error;
    }
  }

  return res.status(500).json({
    message: "Couldn't generate an available anonymous name. Please try again.",
  });
}

export async function login(req, res) {
  const { email, rollNo, identifier, password } = req.body || {};
  const rawLogin = identifier || rollNo || email;

  if (typeof rawLogin !== "string" || typeof password !== "string" || !rawLogin.trim() || !password) {
    return res.status(400).json({ message: "Email or roll number and password are required." });
  }

  const clean = rawLogin.trim();
  const query = clean.includes("@")
    ? { email: clean.toLowerCase() }
    : { rollNumber: clean.toUpperCase() };

  const student = await Student.findOne(query).select("+passwordHash");
  if (!student || !student.isActive || !(await bcrypt.compare(password, student.passwordHash))) {
    return res.status(401).json({ message: "Incorrect credentials or password." });
  }

  if (student.role === "teacher" && !student.isVerified) {
    return res.status(403).json({
      message:
        "Your teacher account is pending admin verification. Please wait for an admin to verify and assign your classes.",
    });
  }

  return sendAuthResponse(res, student);
}
