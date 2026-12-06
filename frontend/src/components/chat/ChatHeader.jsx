import React from "react";
import {
  BarChart3,
  Hash,
  Menu,
  MessageSquare,
  Newspaper,
  Search,
  Settings2,
  Shield,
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
  isAdminView = false,
  onOpenMobileMenu,
  onOpenProfile,
  isOnline = true,
  isSocketConnected = false,
  onlineCount = 0,
  searchQuery = "",
  onSearchChange,
}) {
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
          {isAdminView ? <Shield size={18} /> : <Hash size={18} />}
        </div>

        <div>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
            <h1 style={{ margin: 0 }}>{isAdminView ? "Admin & Faculty Panel" : channelInfo.label}</h1>
            {!isAdminView && (
              <span
                title={isSocketConnected ? "Real-time WebSocket connected" : "Connecting WebSocket..."}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "4px",
                  fontSize: "11px",
                  fontWeight: 600,
                  padding: "2px 8px",
                  borderRadius: "999px",
                  background: isSocketConnected ? "rgba(52,211,153,0.14)" : "rgba(251,191,36,0.14)",
                  color: isSocketConnected ? "#34d399" : "#fbbf24",
                  border: `1px solid ${isSocketConnected ? "rgba(52,211,153,0.3)" : "rgba(251,191,36,0.3)"}`,
                }}
              >
                {isSocketConnected ? <Wifi size={11} /> : <WifiOff size={11} />}
                <span>{isSocketConnected ? "Live" : isOnline ? "Syncing" : "Offline"}</span>
              </span>
            )}
            {!isAdminView && onlineCount > 0 && (
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "4px",
                  fontSize: "11px",
                  color: "var(--cc-text-muted, #8c89a3)",
                }}
              >
                <Users size={12} />
                <span>{onlineCount} online</span>
              </span>
            )}
          </div>
          <p style={{ margin: 0 }}>
            {isAdminView
              ? "Manage students, teachers, classes, and campus activity"
              : channelInfo.description}
          </p>
        </div>
      </div>

      <div className="chat-header-actions" style={{ display: "flex", alignItems: "center", gap: "8px" }}>
        {!isAdminView && (
          <div
            role="tablist"
            aria-label="Channel views"
            style={{
              display: "inline-flex",
              background: "rgba(255,255,255,0.04)",
              border: "1px solid rgba(255,255,255,0.08)",
              borderRadius: "10px",
              padding: "3px",
              gap: "2px",
            }}
          >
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
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "5px",
                    padding: "5px 10px",
                    borderRadius: "7px",
                    border: "none",
                    cursor: "pointer",
                    fontSize: "12px",
                    fontWeight: 600,
                    background: selected ? "var(--cc-primary-solid, #4f46e5)" : "transparent",
                    color: selected ? "#ffffff" : "var(--cc-text-muted, #8c89a3)",
                    transition: "all 150ms ease",
                  }}
                >
                  <Icon size={13} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        )}

        {!isAdminView && activeTab === "chat" && onSearchChange && (
          <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
            <Search
              size={13}
              style={{
                position: "absolute",
                left: "9px",
                color: "var(--cc-text-muted, #8c89a3)",
                pointerEvents: "none",
              }}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Filter chat..."
              aria-label="Filter messages"
              style={{
                width: "130px",
                padding: "5px 24px 5px 26px",
                fontSize: "12px",
                borderRadius: "8px",
                border: "1px solid rgba(255,255,255,0.09)",
                background: "rgba(255,255,255,0.04)",
                color: "var(--cc-text, #ebe8f5)",
                outline: "none",
              }}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange("")}
                aria-label="Clear filter"
                style={{
                  position: "absolute",
                  right: "5px",
                  background: "transparent",
                  border: "none",
                  color: "var(--cc-text-muted, #8c89a3)",
                  cursor: "pointer",
                  padding: "2px",
                  display: "grid",
                  placeItems: "center",
                }}
              >
                <X size={12} />
              </button>
            )}
          </div>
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
