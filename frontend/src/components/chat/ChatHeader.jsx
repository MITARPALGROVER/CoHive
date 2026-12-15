import React from "react";
import {
  BarChart3,
  Hash,
  Mail,
  Menu,
  MessageSquare,
  Moon,
  Newspaper,
  Search,
  Settings2,
  Shield,
  Sun,
  Users,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";

const TABS = [
  { id: "chat", label: "Chat", icon: MessageSquare },
  { id: "feed", label: "Feed", icon: Newspaper },
  { id: "polls", label: "Polls", icon: BarChart3 },
];

export default function ChatHeader({
  channelInfo,
  activeTab,
  onSelectTab,
  viewMode = "channel",
  userRole = "student",
  theme = "dark",
  onToggleTheme,
  onOpenMobileMenu,
  onOpenProfile,
  isOnline = true,
  isSocketConnected = false,
  onlineCount = 0,
  searchQuery = "",
  onSearchChange,
}) {
  const isChannelView = viewMode === "channel";
  const isAdminView = viewMode === "admin";
  const isDMView = viewMode === "dm";
  const isLight = theme === "light";

  return (
    <header className="chat-top-header" style={{ flexWrap: "wrap", gap: "10px" }}>
      <div className="chat-header-channel">
        <button
          type="button"
          className="btn-icon mobile-menu-btn"
          onClick={onOpenMobileMenu}
          aria-label="Open campus channels"
        >
          <Menu size={20} />
        </button>

        <div className="channel-hash-pill">
          {isAdminView ? <Shield size={18} /> : isDMView ? <Mail size={18} /> : <Hash size={18} />}
        </div>

        <div>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
            <h1 style={{ margin: 0 }}>
              {isAdminView
                ? userRole === "admin"
                  ? "Admin Dashboard"
                  : "Teacher Dashboard"
                : isDMView
                ? "Direct Messages"
                : channelInfo.label}
            </h1>
            {isChannelView && (
              <span
                title={isSocketConnected ? "Real-time WebSocket connected" : "Connecting WebSocket..."}
                className={`header-status-pill ${isSocketConnected ? "is-live" : ""}`}
              >
                {isSocketConnected ? <Wifi size={11} /> : <WifiOff size={11} />}
                <span>{isSocketConnected ? "Live" : isOnline ? "Syncing" : "Offline"}</span>
              </span>
            )}
            {isChannelView && onlineCount > 0 && (
              <span className="header-online-count">
                <Users size={12} />
                <span>{onlineCount} online</span>
              </span>
            )}
          </div>
          <p style={{ margin: 0 }}>
            {isAdminView
              ? userRole === "admin"
                ? "Verify teachers, assign class-subject groups, and view all students"
                : "View your assigned classes and student details"
              : isDMView
              ? "Private Student ↔ Teacher messaging with request approval"
              : channelInfo.description}
          </p>
        </div>
      </div>

      <div className="chat-header-actions" style={{ display: "flex", alignItems: "center", gap: "8px" }}>
        {isChannelView && (
          <div className="header-tablist" role="tablist" aria-label="Channel views">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => onSelectTab(tab.id)}
                  className={`header-tab-btn ${selected ? "is-selected" : ""}`}
                >
                  <Icon size={13} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        )}

        {isChannelView && activeTab === "chat" && onSearchChange && (
          <div className="header-search-wrap">
            <Search size={13} className="header-search-icon" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Filter chat..."
              aria-label="Filter messages"
              className="header-search-input"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange("")}
                aria-label="Clear filter"
                className="header-search-clear"
              >
                <X size={12} />
              </button>
            )}
          </div>
        )}

        {onToggleTheme && (
          <button
            type="button"
            className="btn-icon"
            onClick={onToggleTheme}
            title={isLight ? "Switch to dark mode" : "Switch to light mode"}
            aria-label={isLight ? "Switch to dark mode" : "Switch to light mode"}
          >
            {isLight ? <Moon size={17} /> : <Sun size={17} />}
          </button>
        )}

        <button
          type="button"
          className="btn-icon"
          onClick={onOpenProfile}
          title="Profile & Settings"
          aria-label="Open profile settings"
        >
          <Settings2 size={18} />
        </button>
      </div>
    </header>
  );
}
