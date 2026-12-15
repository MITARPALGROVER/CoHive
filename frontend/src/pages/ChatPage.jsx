import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BarChart3, GraduationCap, Mail, MessageCircle, Newspaper, X } from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";
import { useSocket } from "../context/SocketContext.jsx";
import { useTheme } from "../context/ThemeContext.jsx";
import api, { readableError } from "../lib/api.js";
import { canClusterMessages, formatDateDivider, isSameDay } from "../lib/utils.js";
import ChatSidebar, {
  DEFAULT_GLOBAL_CHANNELS,
  mapChannelItem,
} from "../components/chat/ChatSidebar.jsx";
import ChatHeader from "../components/chat/ChatHeader.jsx";
import MessageItem from "../components/chat/MessageItem.jsx";
import MessageComposer from "../components/chat/MessageComposer.jsx";
import DeleteModal from "../components/chat/DeleteModal.jsx";
import ProfileModal from "../components/profile/ProfileModal.jsx";
import FeedView from "../components/feed/FeedView.jsx";
import PollsPanel from "../components/polls/PollsPanel.jsx";
import AdminPanel from "../components/admin/AdminPanel.jsx";
import DMPanel from "../components/dm/DMPanel.jsx";
import { MessageStreamSkeleton } from "../components/ui/Skeleton.jsx";
import "./ChatPage.css";

export default function ChatPage() {
  const { user, logout, updateUser } = useAuth();
  const { socket, isConnected } = useSocket();
  const { theme, toggleTheme } = useTheme();

  const [channels, setChannels] = useState(() =>
    user?.role === "teacher" ? [] : DEFAULT_GLOBAL_CHANNELS
  );
  const [channel, setChannel] = useState("general");
  const [activeTab, setActiveTab] = useState("chat");
  const [viewMode, setViewMode] = useState("channel"); // "channel" | "admin" | "dm"
  const [pendingDMCount, setPendingDMCount] = useState(0);

  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [onlineCount, setOnlineCount] = useState(0);
  const [typingUsers, setTypingUsers] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");

  const [editingId, setEditingId] = useState(null);
  const [replyingTo, setReplyingTo] = useState(null);
  const [pendingDeleteMsg, setPendingDeleteMsg] = useState(null);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  const bottomRef = useRef(null);
  const scrollAreaRef = useRef(null);
  const isPinnedToBottomRef = useRef(true);

  const activeChannel =
    channels.find((item) => item.id === channel) ||
    channels[0] ||
    DEFAULT_GLOBAL_CHANNELS[0];

  const canModerate = user?.role === "admin" || user?.role === "moderator";
  const canAnnounce = ["teacher", "moderator", "admin"].includes(user?.role);

  const handleDMThreadsChange = useCallback((list) => {
    const pending = (list || []).filter((t) => t.status === "pending").length;
    setPendingDMCount(pending);
  }, []);

  // Load user's accessible channels (students: global + own class subjects; teachers: assigned subjects only; admin: all)
  useEffect(() => {
    let mounted = true;
    api
      .get("/channels")
      .then(({ data }) => {
        if (!mounted || !Array.isArray(data?.channels)) return;
        const mapped = data.channels.map(mapChannelItem);
        setChannels(mapped);

        if (mapped.length > 0) {
          setChannel((prev) =>
            mapped.some((c) => c.id === prev) ? prev : mapped[0].id
          );
        } else if (user?.role === "teacher") {
          setViewMode("admin");
          setLoading(false);
        }
      })
      .catch(() => {
        // Fallback only for non-teachers
      });
    return () => {
      mounted = false;
    };
  }, [user?._id, user?.role]);

  // Load DM pending count initially for teachers/students
  useEffect(() => {
    if (user?.role !== "student" && user?.role !== "teacher") return;
    api
      .get("/dms")
      .then(({ data }) => handleDMThreadsChange(data?.threads || []))
      .catch(() => {});
  }, [user?.role, handleDMThreadsChange]);

  const loadMessages = useCallback(
    async (showSkeleton = true) => {
      if (viewMode !== "channel" || !channel) return;
      if (user?.role === "teacher" && channels.length === 0) {
        setLoading(false);
        return;
      }
      if (showSkeleton) setLoading(true);

      try {
        const { data } = await api.get(
          `/messages?channel=${encodeURIComponent(channel)}&limit=100`
        );
        setMessages(data.messages || []);
        setError("");
        setIsOnline(true);
      } catch (err) {
        if (!navigator.onLine) {
          setIsOnline(false);
        } else {
          setError(readableError(err));
        }
      } finally {
        if (showSkeleton) setLoading(false);
      }
    },
    [channel, viewMode, user?.role, channels.length]
  );

  useEffect(() => {
    function handleOnline() {
      setIsOnline(true);
      loadMessages(false);
    }
    function handleOffline() {
      setIsOnline(false);
    }
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [loadMessages]);

  useEffect(() => {
    if (viewMode === "channel" && activeTab === "chat") {
      loadMessages(true);
    }
  }, [loadMessages, viewMode, activeTab]);

  // Socket.IO room subscription & real-time chat events
  useEffect(() => {
    if (!socket || viewMode !== "channel" || !channel) return;

    socket.emit("channel:join", channel);
    setTypingUsers([]);

    function onMessageNew(msg) {
      if (msg.channel !== channel) return;
      setMessages((prev) => (prev.some((m) => m._id === msg._id) ? prev : [...prev, msg]));
    }

    function onMessageUpdated(msg) {
      if (msg.channel !== channel) return;
      setMessages((prev) => prev.map((m) => (m._id === msg._id ? msg : m)));
    }

    function onMessageReaction(msg) {
      if (msg.channel !== channel) return;
      setMessages((prev) => prev.map((m) => (m._id === msg._id ? msg : m)));
    }

    function onMessageDeleted({ messageId, channel: ch }) {
      if (ch !== channel) return;
      setMessages((prev) => prev.filter((m) => m._id !== messageId));
    }

    function onPresence({ channel: ch, onlineCount: count }) {
      if (ch === channel) setOnlineCount(count);
    }

    function onTypingUpdate({ channel: ch, userId, anonymousName, isTyping }) {
      if (ch !== channel || String(userId) === String(user?._id)) return;
      setTypingUsers((prev) => {
        if (isTyping) {
          return prev.some((u) => u.userId === userId)
            ? prev
            : [...prev, { userId, anonymousName }];
        }
        return prev.filter((u) => u.userId !== userId);
      });
    }

    socket.on("message:new", onMessageNew);
    socket.on("message:updated", onMessageUpdated);
    socket.on("message:reaction", onMessageReaction);
    socket.on("message:deleted", onMessageDeleted);
    socket.on("channel:presence", onPresence);
    socket.on("typing:update", onTypingUpdate);

    return () => {
      socket.emit("channel:leave", channel);
      socket.off("message:new", onMessageNew);
      socket.off("message:updated", onMessageUpdated);
      socket.off("message:reaction", onMessageReaction);
      socket.off("message:deleted", onMessageDeleted);
      socket.off("channel:presence", onPresence);
      socket.off("typing:update", onTypingUpdate);
    };
  }, [socket, channel, viewMode, user?._id]);

  function handleMessagesScroll() {
    const el = scrollAreaRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    isPinnedToBottomRef.current = distanceFromBottom < 100;
  }

  useEffect(() => {
    const el = scrollAreaRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;

    const ro = new ResizeObserver(() => {
      if (isPinnedToBottomRef.current) {
        el.scrollTop = el.scrollHeight;
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [loading, activeTab, viewMode]);

  useEffect(() => {
    if (loading || activeTab !== "chat" || viewMode !== "channel") return;
    const el = scrollAreaRef.current;
    if (!el) return;
    if (isPinnedToBottomRef.current) {
      el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    }
  }, [messages.length, loading, activeTab, viewMode]);

  useEffect(() => {
    isPinnedToBottomRef.current = true;
    setReplyingTo(null);
    setSearchQuery("");
  }, [channel]);

  async function handleSendMessage(content, meta = {}) {
    setError("");
    const tempId = `temp-${Date.now()}`;
    const optimisticMsg = {
      _id: tempId,
      authorId: user?._id,
      anonymousName: user?.anonymousName || "You",
      authorRole: user?.role || "student",
      channel,
      type: meta.type || "message",
      announcementMeta: meta.announcementMeta,
      content,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      isOptimistic: true,
    };

    setMessages((prev) => [...prev, optimisticMsg]);

    try {
      const { data } = await api.post("/messages", {
        channel,
        content,
        type: meta.type,
        announcementMeta: meta.announcementMeta,
        replyToId: meta.replyToId,
      });
      if (data?.message) {
        setMessages((prev) => {
          const withoutDup = prev.filter((m) => m._id !== data.message._id);
          return withoutDup.map((m) => (m._id === tempId ? data.message : m));
        });
      }
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m._id !== tempId));
      setError(readableError(err));
    }
  }

  async function handleSaveEdit(messageId, nextContent) {
    try {
      const { data } = await api.patch(`/messages/${messageId}`, {
        content: nextContent,
      });
      setMessages((prev) =>
        prev.map((m) => (m._id === messageId ? data.message : m))
      );
      setEditingId(null);
      setError("");
    } catch (err) {
      setError(readableError(err));
    }
  }

  async function handleToggleReaction(messageId, emoji) {
    try {
      const { data } = await api.post(`/messages/${messageId}/react`, { emoji });
      if (data?.message) {
        setMessages((prev) =>
          prev.map((m) => (m._id === messageId ? data.message : m))
        );
      }
    } catch (err) {
      setError(readableError(err));
    }
  }

  async function handleConfirmDelete(messageId) {
    try {
      await api.delete(`/messages/${messageId}`);
      setMessages((prev) => prev.filter((m) => m._id !== messageId));
      setPendingDeleteMsg(null);
      setError("");
    } catch (err) {
      setError(readableError(err));
    }
  }

  const visibleMessages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return messages;
    return messages.filter(
      (m) =>
        (m.content || "").toLowerCase().includes(q) ||
        (m.anonymousName || "").toLowerCase().includes(q)
    );
  }, [messages, searchQuery]);

  return (
    <div className="chat-app-shell" data-theme={theme}>
      <ChatSidebar
        channels={channels}
        activeChannel={channel}
        viewMode={viewMode}
        pendingDMCount={pendingDMCount}
        onSelectChannel={(nextId) => {
          setViewMode("channel");
          setChannel(nextId);
          setEditingId(null);
          setError("");
        }}
        onSelectAdmin={() => {
          setViewMode("admin");
          setError("");
        }}
        onSelectDM={() => {
          setViewMode("dm");
          setError("");
        }}
        user={user}
        onOpenProfile={() => setIsProfileOpen(true)}
        onLogout={logout}
        isOpen={isMobileSidebarOpen}
        onClose={() => setIsMobileSidebarOpen(false)}
      />

      <main className="chat-viewport">
        <ChatHeader
          channelInfo={activeChannel}
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          viewMode={viewMode}
          userRole={user?.role}
          theme={theme}
          onToggleTheme={toggleTheme}
          onOpenMobileMenu={() => setIsMobileSidebarOpen(true)}
          onOpenProfile={() => setIsProfileOpen(true)}
          isOnline={isOnline}
          isSocketConnected={isConnected}
          onlineCount={onlineCount}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
        />

        {viewMode === "admin" ? (
          <AdminPanel
            user={user}
            onOpenChannel={(slug) => {
              setViewMode("channel");
              setChannel(slug);
              setActiveTab("chat");
            }}
          />
        ) : viewMode === "dm" ? (
          <DMPanel user={user} onThreadsChange={handleDMThreadsChange} />
        ) : activeTab === "feed" ? (
          <FeedView channel={channel} user={user} />
        ) : activeTab === "polls" ? (
          <PollsPanel channel={channel} user={user} />
        ) : loading ? (
          <MessageStreamSkeleton count={5} />
        ) : (
          <>
            <section
              ref={scrollAreaRef}
              onScroll={handleMessagesScroll}
              className="messages-scroll-area"
              aria-label={`#${activeChannel.label} conversation`}
            >
                <div className="feed-intro-card">
                  <div className="feed-intro-icon">
                    <activeChannel.icon size={22} />
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <span className="feed-intro-eyebrow">
                      <GraduationCap size={12} />
                      {activeChannel.kind === "subject"
                        ? `Course Room${activeChannel.classCode ? ` · ${activeChannel.classCode}` : ""}${
                            activeChannel.subjectCode ? ` · ${activeChannel.subjectCode}` : ""
                          }`
                        : "Campus Discussion Channel"}
                    </span>
                    <h2>Welcome to #{activeChannel.label}</h2>
                    <p>{activeChannel.description}</p>
                    <div className="feed-intro-actions">
                      <button
                        type="button"
                        className="intro-chip-btn"
                        onClick={() => setActiveTab("feed")}
                      >
                        <Newspaper size={13} /> Class Feed
                      </button>
                      <button
                        type="button"
                        className="intro-chip-btn"
                        onClick={() => setActiveTab("polls")}
                      >
                        <BarChart3 size={13} /> Live Polls
                      </button>
                      {user?.role === "student" && (
                        <button
                          type="button"
                          className="intro-chip-btn"
                          onClick={() => setViewMode("dm")}
                        >
                          <Mail size={13} /> Message Faculty
                        </button>
                      )}
                    </div>
                  </div>
                </div>

              {error && (
                <div
                  className="alert-banner error"
                  style={{ position: "sticky", top: "8px", zIndex: 10 }}
                >
                  <span>{error}</span>
                  <button
                    type="button"
                    className="btn-icon"
                    style={{ marginLeft: "auto", width: "24px", height: "24px" }}
                    onClick={() => setError("")}
                    aria-label="Dismiss error"
                  >
                    <X size={14} />
                  </button>
                </div>
              )}

              {visibleMessages.length === 0 ? (
                <div className="feed-empty-state">
                  <div className="empty-icon-wrap">
                    <MessageCircle size={28} />
                  </div>
                  <h3>
                    {searchQuery
                      ? `No messages matching "${searchQuery}"`
                      : `Quiet in #${activeChannel.label}`}
                  </h3>
                  <p>
                    {searchQuery
                      ? "Try a different keyword or clear the filter."
                      : "Be the first to break the ice! Your real name stays private."}
                  </p>
                </div>
              ) : (
                visibleMessages.map((msg, index) => {
                  const prevMsg = visibleMessages[index - 1];
                  const showDateDivider =
                    !prevMsg || !isSameDay(prevMsg.createdAt, msg.createdAt);
                  const isClustered =
                    !showDateDivider && canClusterMessages(prevMsg, msg);
                  const isOwn =
                    String(msg.authorId || msg.author?._id || "") ===
                    String(user?._id || "");

                  return (
                    <React.Fragment key={msg._id}>
                      {showDateDivider && (
                        <div className="date-divider" role="separator">
                          <span className="date-divider-pill">
                            {formatDateDivider(msg.createdAt)}
                          </span>
                        </div>
                      )}

                      <MessageItem
                        message={msg}
                        isOwn={isOwn}
                        canModerate={canModerate}
                        currentUserId={user?._id}
                        isLeadInGroup={!isClustered}
                        isEditing={editingId === msg._id}
                        onStartEdit={(id) => setEditingId(id)}
                        onCancelEdit={() => setEditingId(null)}
                        onSaveEdit={handleSaveEdit}
                        onRequestDelete={(target) => setPendingDeleteMsg(target)}
                        onReply={(target) => setReplyingTo(target)}
                        onReact={handleToggleReaction}
                      />
                    </React.Fragment>
                  );
                })
              )}

              <div ref={bottomRef} style={{ height: "1px" }} />
            </section>

              {typingUsers.length > 0 && (
                <div className="typing-indicator-bar" aria-live="polite">
                  <span className="typing-dots" aria-hidden="true">
                    <span />
                    <span />
                    <span />
                  </span>
                  <span>
                    {typingUsers.map((u) => u.anonymousName).join(", ")}{" "}
                    {typingUsers.length === 1 ? "is" : "are"} typing…
                  </span>
                </div>
              )}

            <MessageComposer
              channelName={activeChannel.label}
              userAlias={user?.anonymousName}
              canAnnounce={canAnnounce}
              replyingTo={replyingTo}
              onCancelReply={() => setReplyingTo(null)}
              onTypingStart={() => socket?.emit("typing:start", { channel })}
              onTypingStop={() => socket?.emit("typing:stop", { channel })}
              onSend={handleSendMessage}
              disabled={!isOnline}
            />
          </>
        )}
      </main>

      <DeleteModal
        isOpen={!!pendingDeleteMsg}
        message={pendingDeleteMsg}
        onClose={() => setPendingDeleteMsg(null)}
        onConfirm={handleConfirmDelete}
      />

      <ProfileModal
        isOpen={isProfileOpen}
        onClose={() => setIsProfileOpen(false)}
        user={user}
        onUpdateUser={(updated) => updateUser(updated)}
      />
    </div>
  );
}
