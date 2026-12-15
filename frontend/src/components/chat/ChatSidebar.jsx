import React from "react";
import {
  BookOpen,
  CalendarDays,
  GraduationCap,
  LogOut,
  Mail,
  MessageCircle,
  MessageSquarePlus,
  Settings2,
  Shield,
  ShieldAlert,
  X,
} from "lucide-react";
import Avatar from "../ui/Avatar.jsx";

export const DEFAULT_GLOBAL_CHANNELS = [
  {
    id: "general",
    slug: "general",
    label: "General",
    description: "Anything on your mind",
    kind: "global",
    icon: MessageCircle,
  },
  {
    id: "feedback",
    slug: "feedback",
    label: "Feedback",
    description: "Course & campus suggestions",
    kind: "global",
    icon: MessageSquarePlus,
  },
  {
    id: "complaints",
    slug: "complaints",
    label: "Complaints",
    description: "Raise campus concerns",
    kind: "global",
    icon: ShieldAlert,
  },
  {
    id: "events",
    slug: "events",
    label: "Events",
    description: "What's happening around campus",
    kind: "global",
    icon: CalendarDays,
  },
];

const ICON_MAP = {
  general: MessageCircle,
  feedback: MessageSquarePlus,
  complaints: ShieldAlert,
  events: CalendarDays,
};

export function mapChannelItem(ch) {
  return {
    id: ch.slug,
    slug: ch.slug,
    label: ch.name,
    description: ch.description || "Campus discussion room",
    kind: ch.kind || "global",
    classCode: ch.classCode || "",
    subjectCode: ch.subjectCode || "",
    icon: ICON_MAP[ch.slug] || BookOpen,
  };
}

export default function ChatSidebar({
  channels = DEFAULT_GLOBAL_CHANNELS,
  activeChannel,
  viewMode = "channel", // "channel" | "admin" | "dm"
  pendingDMCount = 0,
  onSelectChannel,
  onSelectAdmin,
  onSelectDM,
  user,
  onOpenProfile,
  onLogout,
  isOpen,
  onClose,
}) {
  const globalList = channels.filter((c) => c.kind !== "subject");
  const subjectList = channels.filter((c) => c.kind === "subject");
  const isStaff = user?.role === "admin" || user?.role === "teacher";
  const canUseDM = user?.role === "student" || user?.role === "teacher";

  return (
    <>
      {isOpen && (
        <div
          className="sidebar-backdrop"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`app-sidebar ${isOpen ? "is-open" : ""}`}
        aria-label="Campus navigation"
      >
        <div className="sidebar-header">
          <div className="sidebar-brand-stack">
            <span className="brand-icon-box" style={{ width: "34px", height: "34px" }}>
              <MessageCircle size={18} />
            </span>
            <div>
              <span className="sidebar-brand-title">CoHive</span>
              <span className="sidebar-brand-sub">
                <GraduationCap size={11} /> Campus Hub
              </span>
            </div>
          </div>

          {isOpen && (
            <button
              type="button"
              className="btn-icon"
              style={{ color: "var(--sidebar-muted)" }}
              onClick={onClose}
              aria-label="Close sidebar"
            >
              <X size={18} />
            </button>
          )}
        </div>

        <nav className="channel-nav" aria-label="Channels">
          {globalList.length > 0 && (
            <>
              <span className="nav-section-title">
                <span>Global Channels</span>
                <span>{String(globalList.length).padStart(2, "0")}</span>
              </span>

              {globalList.map((item) => {
                const Icon = item.icon || MessageCircle;
                const isActive = viewMode === "channel" && activeChannel === item.id;

                return (
                  <button
                    key={item.id}
                    type="button"
                    data-tone={item.slug}
                    className={`channel-tab ${isActive ? "is-active" : ""}`}
                    onClick={() => {
                      onSelectChannel(item.id);
                      if (onClose) onClose();
                    }}
                    aria-current={isActive ? "true" : undefined}
                  >
                    <span className="channel-tab-icon">
                      <Icon size={16} />
                    </span>

                    <span className="channel-tab-info">
                      <span className="channel-tab-name">#{item.label}</span>
                      <span className="channel-tab-desc">{item.description}</span>
                    </span>

                    {isActive && <span className="active-channel-indicator" />}
                  </button>
                );
              })}
            </>
          )}

          <span className="nav-section-title" style={{ marginTop: globalList.length > 0 ? "12px" : "0" }}>
            <span>
              {user?.role === "teacher"
                ? "Assigned Subjects"
                : user?.role === "admin"
                ? "All Class Subjects"
                : `${user?.group || "Class"} Subjects`}
            </span>
            <span>{String(subjectList.length).padStart(2, "0")}</span>
          </span>

          {subjectList.length === 0 ? (
            <div style={{ padding: "8px 12px", fontSize: "12px", color: "var(--sidebar-muted)" }}>
              {user?.role === "teacher"
                ? "No subjects assigned yet. Ask an admin to assign your classes."
                : "No subject rooms linked to your class yet."}
            </div>
          ) : (
            subjectList.map((item) => {
              const Icon = item.icon || BookOpen;
              const isActive = viewMode === "channel" && activeChannel === item.id;

              return (
                <button
                  key={item.id}
                  type="button"
                  data-tone="subject"
                  className={`channel-tab ${isActive ? "is-active" : ""}`}
                  onClick={() => {
                    onSelectChannel(item.id);
                    if (onClose) onClose();
                  }}
                  aria-current={isActive ? "true" : undefined}
                >
                  <span className="channel-tab-icon">
                    <Icon size={16} />
                  </span>

                  <span className="channel-tab-info">
                    <span className="channel-tab-name">{item.label}</span>
                    <span className="channel-tab-desc">{item.description}</span>
                  </span>

                  {isActive && <span className="active-channel-indicator" />}
                </button>
              );
            })
          )}

          {canUseDM && (
            <>
              <span className="nav-section-title" style={{ marginTop: "12px" }}>
                <span>Direct Messages</span>
                {pendingDMCount > 0 && (
                  <span style={{ color: "#fbbf24" }}>{pendingDMCount} REQ</span>
                )}
              </span>

              <button
                type="button"
                data-tone="dm"
                className={`channel-tab ${viewMode === "dm" ? "is-active" : ""}`}
                onClick={() => {
                  onSelectDM?.();
                  if (onClose) onClose();
                }}
                aria-current={viewMode === "dm" ? "true" : undefined}
              >
                <span className="channel-tab-icon">
                  <Mail size={16} />
                </span>
                <span className="channel-tab-info">
                  <span className="channel-tab-name">
                    {user?.role === "teacher" ? "Student DMs" : "DM Teachers"}
                  </span>
                  <span className="channel-tab-desc">
                    {user?.role === "teacher"
                      ? "Approve requests & reply"
                      : "Request private teacher chat"}
                  </span>
                </span>
                {viewMode === "dm" && <span className="active-channel-indicator" />}
              </button>
            </>
          )}

          {isStaff && (
            <>
              <span className="nav-section-title" style={{ marginTop: "12px" }}>
                <span>Dashboard</span>
                <span>{user.role.toUpperCase()}</span>
              </span>

              <button
                type="button"
                data-tone="admin"
                className={`channel-tab ${viewMode === "admin" ? "is-active" : ""}`}
                onClick={() => {
                  onSelectAdmin?.();
                  if (onClose) onClose();
                }}
                aria-current={viewMode === "admin" ? "true" : undefined}
              >
                <span className="channel-tab-icon">
                  <Shield size={16} />
                </span>
                <span className="channel-tab-info">
                  <span className="channel-tab-name">
                    {user?.role === "admin" ? "Admin Dashboard" : "Teacher Dashboard"}
                  </span>
                  <span className="channel-tab-desc">
                    {user?.role === "admin"
                      ? "Verify teachers, assign & view all"
                      : "View your students & classes"}
                  </span>
                </span>
                {viewMode === "admin" && <span className="active-channel-indicator" />}
              </button>
            </>
          )}
        </nav>

        <div className="sidebar-footer">
          <button
            type="button"
            className="profile-trigger"
            onClick={onOpenProfile}
            title="Edit student profile & anonymous handle"
          >
            <span className="profile-avatar-wrap">
              <Avatar name={user?.anonymousName || "V"} size={34} />
              <span className="profile-online-dot" aria-hidden="true" />
            </span>

            <div className="profile-trigger-info">
              <strong>{user?.anonymousName || "Member"}</strong>
              <small>
                {user?.role === "teacher"
                  ? "Faculty Member"
                  : user?.role === "admin"
                  ? "Campus Admin"
                  : user?.group
                  ? `${user.group} · Student`
                  : user?.role || "Member"}
              </small>
            </div>

            <Settings2 size={16} style={{ color: "var(--sidebar-muted)", flexShrink: 0 }} />
          </button>

          <div className="logout-strip">
            <span style={{ fontSize: "11px", color: "var(--sidebar-muted)" }}>
              {user?.rollNumber || "Verified Member"}
            </span>
            <button type="button" className="logout-btn" onClick={onLogout}>
              <LogOut size={14} /> Sign out
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
