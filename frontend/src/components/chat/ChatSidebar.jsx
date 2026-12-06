import React from "react";
import {
  BookOpen,
  CalendarDays,
  LogOut,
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
    icon: ICON_MAP[ch.slug] || BookOpen,
  };
}

export default function ChatSidebar({
  channels = DEFAULT_GLOBAL_CHANNELS,
  activeChannel,
  isAdminView = false,
  onSelectChannel,
  onSelectAdmin,
  user,
  onOpenProfile,
  onLogout,
  isOpen,
  onClose,
}) {
  const globalList = channels.filter((c) => c.kind !== "subject");
  const subjectList = channels.filter((c) => c.kind === "subject");
  const isStaff = user?.role === "admin" || user?.role === "teacher";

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
          <div className="auth-brand" style={{ fontSize: "19px" }}>
            <span className="brand-icon-box" style={{ width: "32px", height: "32px" }}>
              <MessageCircle size={18} />
            </span>
            <span>CoHive</span>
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
          <span className="nav-section-title">
            <span>Global Channels</span>
            <span>{String(globalList.length).padStart(2, "0")}</span>
          </span>

          {globalList.map((item) => {
            const Icon = item.icon || MessageCircle;
            const isActive = !isAdminView && activeChannel === item.id;

            return (
              <button
                key={item.id}
                type="button"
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

          {subjectList.length > 0 && (
            <>
              <span className="nav-section-title" style={{ marginTop: "12px" }}>
                <span>Subject Rooms</span>
                <span>{String(subjectList.length).padStart(2, "0")}</span>
              </span>

              {subjectList.map((item) => {
                const Icon = item.icon || BookOpen;
                const isActive = !isAdminView && activeChannel === item.id;

                return (
                  <button
                    key={item.id}
                    type="button"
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
              })}
            </>
          )}

          {isStaff && (
            <>
              <span className="nav-section-title" style={{ marginTop: "12px" }}>
                <span>Management</span>
                <span>{user.role.toUpperCase()}</span>
              </span>

              <button
                type="button"
                className={`channel-tab ${isAdminView ? "is-active" : ""}`}
                onClick={() => {
                  onSelectAdmin?.();
                  if (onClose) onClose();
                }}
                aria-current={isAdminView ? "true" : undefined}
              >
                <span className="channel-tab-icon">
                  <Shield size={16} />
                </span>
                <span className="channel-tab-info">
                  <span className="channel-tab-name">Campus Panel</span>
                  <span className="channel-tab-desc">Directory, classes & stats</span>
                </span>
                {isAdminView && <span className="active-channel-indicator" />}
              </button>
            </>
          )}
        </nav>

        <div className="sidebar-footer">
          <div className="safety-note">
            <ShieldAlert size={16} />
            <div>
              <strong>Respectful Campus</strong>
              <p style={{ margin: "2px 0 0 0", fontSize: "11px", color: "var(--sidebar-muted)" }}>
                Anonymous handles protect your voice, but campus community rules still apply.
              </p>
            </div>
          </div>

          <button
            type="button"
            className="profile-trigger"
            onClick={onOpenProfile}
            title="Edit student profile & anonymous handle"
          >
            <Avatar name={user?.anonymousName || "V"} size={32} />

            <div className="profile-trigger-info">
              <strong>{user?.anonymousName || "Student Member"}</strong>
              <small>{user?.group || "Student"}</small>
            </div>

            <Settings2 size={16} style={{ color: "var(--sidebar-muted)", flexShrink: 0 }} />
          </button>

          <div className="logout-strip">
            <span style={{ fontSize: "11px", color: "var(--sidebar-muted)" }}>
              {user?.rollNumber || "Verified Student"}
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
