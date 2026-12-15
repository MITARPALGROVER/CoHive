import Channel from "../models/Channel.js";

export async function getAccessibleChannelsForUser(user) {
  const allChannels = await Channel.find().sort({ kind: 1, classCode: 1, subjectCode: 1, name: 1 }).lean();

  if (user.role === "admin") {
    return allChannels;
  }

  if (user.role === "teacher") {
    if (!user.isVerified) return [];
    const userIdStr = String(user._id);
    const assignedSlugs = new Set((user.assignedChannelSlugs || []).map((s) => s.toLowerCase()));

    // Teachers are removed from global groups and only see their assigned class-subject rooms
    return allChannels.filter((ch) => {
      if (ch.kind !== "subject") return false;
      const inTeacherRefs = (ch.teacherRefs || []).some((tid) => String(tid) === userIdStr);
      return inTeacherRefs || assignedSlugs.has(ch.slug);
    });
  }

  // Students (and moderators): global channels + ONLY their own class's subject channels
  const userClassCode = (user.group || "").trim().toUpperCase();
  const userClassId = user.classRef ? String(user.classRef) : null;

  return allChannels.filter((ch) => {
    if (ch.kind === "global") return true;
    if (ch.classCode && userClassCode && ch.classCode.toUpperCase() === userClassCode) return true;
    if (userClassId && (ch.classRefs || []).some((cid) => String(cid) === userClassId)) return true;
    return false;
  });
}

export async function canUserAccessChannel(user, rawSlug) {
  if (!user || !rawSlug || typeof rawSlug !== "string") return false;
  const slug = rawSlug.trim().toLowerCase();
  const channel = await Channel.findOne({ slug }).lean();
  if (!channel) return false;

  if (user.role === "admin") return true;

  if (user.role === "teacher") {
    if (!user.isVerified || channel.kind !== "subject") return false;
    const userIdStr = String(user._id);
    const assignedSlugs = new Set((user.assignedChannelSlugs || []).map((s) => s.toLowerCase()));
    return (
      (channel.teacherRefs || []).some((tid) => String(tid) === userIdStr) ||
      assignedSlugs.has(channel.slug)
    );
  }

  if (channel.kind === "global") return true;
  const userClassCode = (user.group || "").trim().toUpperCase();
  const userClassId = user.classRef ? String(user.classRef) : null;
  if (channel.classCode && userClassCode && channel.classCode.toUpperCase() === userClassCode) {
    return true;
  }
  return Boolean(userClassId && (channel.classRefs || []).some((cid) => String(cid) === userClassId));
}
