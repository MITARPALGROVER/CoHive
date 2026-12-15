import React, { useCallback, useEffect, useRef, useState } from "react";
import { Check, Clock, Mail, Plus, Send, X } from "lucide-react";
import api, { readableError } from "../../lib/api.js";
import { formatTime } from "../../lib/utils.js";
import { useSocket } from "../../context/SocketContext.jsx";
import Button from "../ui/Button.jsx";

export default function DMPanel({ user, onThreadsChange }) {
  const { socket } = useSocket();
  const [threads, setThreads] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [activeThreadId, setActiveThreadId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Student DM request form
  const [showRequestForm, setShowRequestForm] = useState(false);
  const [selectedTeacherId, setSelectedTeacherId] = useState("");
  const [requestNote, setRequestNote] = useState("");
  const [sendingReq, setSendingReq] = useState(false);

  const dmScrollRef = useRef(null);
  const isPinnedToBottomRef = useRef(true);
  const instantScrollNextRef = useRef(true);

  const isStudent = user?.role === "student";
  const isTeacher = user?.role === "teacher";

  const loadThreads = useCallback(async () => {
    setLoading(true);
    try {
      const [threadsRes, teachersRes] = await Promise.all([
        api.get("/dms"),
        isStudent ? api.get("/dms/teachers") : Promise.resolve({ data: { teachers: [] } }),
      ]);
      const list = threadsRes.data.threads || [];
      setThreads(list);
      onThreadsChange?.(list);
      if (isStudent) {
        const tList = teachersRes.data.teachers || [];
        setTeachers(tList);
        if (!selectedTeacherId && tList.length > 0) {
          setSelectedTeacherId(tList[0]._id);
        }
      }
      if (!activeThreadId && list.length > 0) {
        setActiveThreadId(list[0]._id);
      }
      setError("");
    } catch (err) {
      setError(readableError(err));
    } finally {
      setLoading(false);
    }
  }, [isStudent, activeThreadId, selectedTeacherId, onThreadsChange]);

  useEffect(() => {
    loadThreads();
  }, [loadThreads]);

  const activeThread = threads.find((t) => t._id === activeThreadId) || null;

  useEffect(() => {
    isPinnedToBottomRef.current = true;
    instantScrollNextRef.current = true;
  }, [activeThreadId]);

  useEffect(() => {
    if (!activeThread || activeThread.status !== "approved") {
      setMessages([]);
      return;
    }
    let mounted = true;
    setMessages([]);
    api
      .get(`/dms/${activeThread._id}/messages`)
      .then(({ data }) => {
        if (mounted) {
          instantScrollNextRef.current = true;
          setMessages(data.messages || []);
        }
      })
      .catch((err) => {
        if (mounted) setError(readableError(err));
      });
    return () => {
      mounted = false;
    };
  }, [activeThread?._id, activeThread?.status]);

  function handleDMScroll() {
    const el = dmScrollRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    isPinnedToBottomRef.current = distanceFromBottom < 100;
  }

  useEffect(() => {
    const el = dmScrollRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;

    const ro = new ResizeObserver(() => {
      if (isPinnedToBottomRef.current) {
        el.scrollTop = el.scrollHeight;
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [activeThreadId, activeThread?.status]);

  useEffect(() => {
    if (!activeThread || activeThread.status !== "approved") return;
    const el = dmScrollRef.current;
    if (!el || messages.length === 0) return;

    if (instantScrollNextRef.current) {
      el.scrollTop = el.scrollHeight;
      instantScrollNextRef.current = false;
      return;
    }

    if (isPinnedToBottomRef.current) {
      el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    }
  }, [messages, activeThread?._id, activeThread?.status]);

  useEffect(() => {
    if (!socket) return;

    if (activeThreadId) {
      socket.emit("dm:join", activeThreadId);
    }

    function onDMNew(msg) {
      if (msg.threadId === activeThreadId) {
        setMessages((prev) => (prev.some((m) => m._id === msg._id) ? prev : [...prev, msg]));
      }
    }

    function onDMStatus(updatedThread) {
      setThreads((prev) => {
        const next = prev.map((t) => (t._id === updatedThread._id ? updatedThread : t));
        onThreadsChange?.(next);
        return next;
      });
    }

    function onDMRequest(newThread) {
      setThreads((prev) => {
        const exists = prev.some((t) => t._id === newThread._id);
        const next = exists
          ? prev.map((t) => (t._id === newThread._id ? newThread : t))
          : [newThread, ...prev];
        onThreadsChange?.(next);
        return next;
      });
    }

    socket.on("dm:new", onDMNew);
    socket.on("dm:status", onDMStatus);
    socket.on("dm:request", onDMRequest);

    return () => {
      if (activeThreadId) socket.emit("dm:leave", activeThreadId);
      socket.off("dm:new", onDMNew);
      socket.off("dm:status", onDMStatus);
      socket.off("dm:request", onDMRequest);
    };
  }, [socket, activeThreadId, onThreadsChange]);

  async function handleSendRequest(e) {
    e.preventDefault();
    if (!selectedTeacherId || sendingReq) return;
    setSendingReq(true);
    try {
      const { data } = await api.post("/dms/request", {
        teacherId: selectedTeacherId,
        requestMessage: requestNote.trim(),
      });
      if (data?.thread) {
        setThreads((prev) => {
          const exists = prev.some((t) => t._id === data.thread._id);
          const next = exists
            ? prev.map((t) => (t._id === data.thread._id ? data.thread : t))
            : [data.thread, ...prev];
          onThreadsChange?.(next);
          return next;
        });
        setActiveThreadId(data.thread._id);
      }
      setRequestNote("");
      setShowRequestForm(false);
      setError("");
    } catch (err) {
      setError(readableError(err));
    } finally {
      setSendingReq(false);
    }
  }

  async function handleRespond(threadId, action) {
    try {
      const { data } = await api.patch(`/dms/${threadId}/respond`, { action });
      if (data?.thread) {
        setThreads((prev) => {
          const next = prev.map((t) => (t._id === threadId ? data.thread : t));
          onThreadsChange?.(next);
          return next;
        });
      }
      setError("");
    } catch (err) {
      setError(readableError(err));
    }
  }

  async function handleSendMessage(e) {
    e.preventDefault();
    if (!draft.trim() || !activeThread || activeThread.status !== "approved") return;
    const text = draft.trim();
    setDraft("");
    isPinnedToBottomRef.current = true;
    try {
      const { data } = await api.post(`/dms/${activeThread._id}/messages`, { content: text });
      if (data?.message) {
        setMessages((prev) =>
          prev.some((m) => m._id === data.message._id) ? prev : [...prev, data.message]
        );
      }
    } catch (err) {
      setError(readableError(err));
    }
  }

  return (
    <section
      aria-label="Direct Messages"
      style={{
        flex: 1,
        minHeight: 0,
        overflow: "hidden",
        padding: "18px",
        display: "grid",
        gridTemplateColumns: "280px 1fr",
        gridTemplateRows: "minmax(0, 1fr)",
        gap: "16px",
      }}
    >
      {/* Thread List */}
      <div
        className="panel-card"
        style={{
          padding: "14px",
          display: "flex",
          flexDirection: "column",
          gap: "10px",
          minHeight: 0,
          overflowY: "auto",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <strong style={{ fontSize: "14px", display: "flex", alignItems: "center", gap: "6px", color: "var(--cc-text-strong)" }}>
            <Mail size={15} color="var(--cc-primary)" />
            <span>{isTeacher ? "Student Requests & DMs" : "Teacher DMs"}</span>
          </strong>
          {isStudent && (
            <button
              type="button"
              onClick={() => setShowRequestForm((prev) => !prev)}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "4px",
                padding: "4px 8px",
                fontSize: "11px",
                fontWeight: 600,
                borderRadius: "7px",
                border: "none",
                background: "var(--cc-primary-solid)",
                color: "#fff",
                cursor: "pointer",
              }}
            >
              <Plus size={12} /> Request
            </button>
          )}
        </div>

        {showRequestForm && isStudent && (
          <form
            onSubmit={handleSendRequest}
            style={{
              padding: "10px",
              borderRadius: "10px",
              background: "var(--cc-primary-soft)",
              border: "1px solid var(--cc-border-accent)",
              display: "grid",
              gap: "8px",
            }}
          >
            <select
              value={selectedTeacherId}
              onChange={(e) => setSelectedTeacherId(e.target.value)}
              className="panel-input"
              style={{ padding: "7px 8px", fontSize: "12px" }}
            >
              {teachers.map((t) => (
                <option key={t._id} value={t._id}>
                  {t.name} ({t.anonymousName})
                </option>
              ))}
            </select>
            <textarea
              value={requestNote}
              onChange={(e) => setRequestNote(e.target.value)}
              placeholder="Optional reason for DM request..."
              rows={2}
              maxLength={500}
              className="panel-input"
              style={{ padding: "7px 8px", fontSize: "12px", resize: "none" }}
            />
            <Button type="submit" variant="primary" loading={sendingReq} disabled={!selectedTeacherId}>
              Send Request
            </Button>
          </form>
        )}

        {loading ? (
          <p style={{ fontSize: "12px", color: "var(--cc-text-muted)" }}>Loading DMs...</p>
        ) : threads.length === 0 ? (
          <p style={{ fontSize: "12px", color: "var(--cc-text-muted)" }}>
            {isStudent
              ? "No DM threads yet. Click Request to message a teacher."
              : "No student DM requests yet."}
          </p>
        ) : (
          threads.map((t) => {
            const title = isTeacher
              ? `${t.student?.anonymousName || "Student"} (${t.student?.group || ""})`
              : t.teacher?.name || "Teacher";
            const selected = t._id === activeThreadId;
            const badgeColor =
              t.status === "approved"
                ? "var(--cc-emerald)"
                : t.status === "pending"
                ? "var(--cc-amber)"
                : "var(--cc-danger)";

            return (
              <button
                key={t._id}
                type="button"
                onClick={() => setActiveThreadId(t._id)}
                style={{
                  textAlign: "left",
                  padding: "10px",
                  borderRadius: "10px",
                  cursor: "pointer",
                  border: selected
                    ? "1px solid var(--cc-border-accent)"
                    : "1px solid var(--cc-border)",
                  background: selected ? "var(--cc-primary-soft)" : "var(--cc-surface-soft)",
                  color: "var(--cc-text-strong)",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <strong style={{ fontSize: "13px" }}>{title}</strong>
                  <span style={{ fontSize: "10px", fontWeight: 700, textTransform: "uppercase", color: badgeColor }}>
                    {t.status}
                  </span>
                </div>
                {t.requestMessage && (
                  <p
                    style={{
                      margin: "4px 0 0 0",
                      fontSize: "11px",
                      color: "var(--cc-text-muted)",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {t.requestMessage}
                  </p>
                )}
              </button>
            );
          })
        )}
      </div>

      {/* Conversation Pane */}
      <div
        className="panel-card"
        style={{
          padding: "16px",
          display: "flex",
          flexDirection: "column",
          minHeight: 0,
          overflow: "hidden",
        }}
      >
        {error && (
          <div className="alert-banner error" style={{ marginBottom: "10px" }}>
            <span>{error}</span>
          </div>
        )}

        {!activeThread ? (
          <div style={{ margin: "auto", textAlign: "center", color: "var(--cc-text-muted)" }}>
            <Mail size={28} style={{ marginBottom: "8px", opacity: 0.7 }} />
            <p>Select a DM thread or request a private chat with a teacher.</p>
          </div>
        ) : activeThread.status === "pending" ? (
          <div style={{ margin: "auto", textAlign: "center", maxWidth: "380px" }}>
            <Clock size={30} color="var(--cc-amber)" style={{ marginBottom: "8px" }} />
            <h3 style={{ margin: "0 0 6px 0", color: "var(--cc-text-strong)" }}>DM Request Pending</h3>
            {activeThread.requestMessage && (
              <p style={{ fontSize: "13px", color: "var(--cc-text-secondary)", marginBottom: "12px" }}>
                "{activeThread.requestMessage}"
              </p>
            )}
            {isTeacher ? (
              <div style={{ display: "flex", gap: "10px", justifyContent: "center" }}>
                <Button variant="primary" icon={Check} onClick={() => handleRespond(activeThread._id, "approve")}>
                  Approve DM
                </Button>
                <Button variant="ghost" icon={X} onClick={() => handleRespond(activeThread._id, "reject")}>
                  Decline
                </Button>
              </div>
            ) : (
              <p style={{ fontSize: "12px", color: "var(--cc-text-muted)" }}>
                Waiting for {activeThread.teacher?.name} to approve your request.
              </p>
            )}
          </div>
        ) : activeThread.status === "rejected" ? (
          <div style={{ margin: "auto", textAlign: "center", color: "var(--cc-danger)" }}>
            <p>This DM request was declined.</p>
          </div>
        ) : (
          <>
            <div style={{ paddingBottom: "10px", borderBottom: "1px solid var(--cc-border)", marginBottom: "12px" }}>
              <strong style={{ color: "var(--cc-text-strong)" }}>
                {isTeacher
                  ? `${activeThread.student?.anonymousName} · ${activeThread.student?.group}`
                  : activeThread.teacher?.name}
              </strong>
              <span style={{ fontSize: "11px", color: "var(--cc-emerald)", marginLeft: "8px" }}>Approved · Real-time</span>
            </div>

            <div
              ref={dmScrollRef}
              onScroll={handleDMScroll}
              style={{
                flex: 1,
                minHeight: 0,
                overflowY: "auto",
                display: "flex",
                flexDirection: "column",
                gap: "3px",
                paddingRight: "6px",
                marginBottom: "12px",
              }}
            >
              {messages.length === 0 ? (
                <p style={{ fontSize: "12px", color: "var(--cc-text-muted)" }}>No messages yet. Say hello!</p>
              ) : (
                messages.map((m, idx) => {
                  const isMine = String(m.senderId) === String(user?._id);
                  const prev = messages[idx - 1];
                  const next = messages[idx + 1];
                  const isFirstInRun = !prev || String(prev.senderId) !== String(m.senderId);
                  const isLastInRun = !next || String(next.senderId) !== String(m.senderId);

                  return (
                    <div
                      key={m._id}
                      style={{
                        alignSelf: isMine ? "flex-end" : "flex-start",
                        maxWidth: "75%",
                        marginTop: isFirstInRun && idx > 0 ? "10px" : "0px",
                        padding: "8px 13px",
                        borderRadius: isMine
                          ? `14px ${isFirstInRun ? "14px" : "5px"} ${isLastInRun ? "4px" : "5px"} 14px`
                          : `${isFirstInRun ? "14px" : "5px"} 14px 14px ${isLastInRun ? "4px" : "5px"}`,
                        background: isMine ? "var(--cc-dm-mine-bg)" : "var(--cc-dm-peer-bg)",
                        color: isMine ? "var(--cc-dm-mine-text)" : "var(--cc-text)",
                        border: isMine ? "none" : "1px solid var(--cc-border)",
                      }}
                    >
                      {isFirstInRun && (
                        <div
                          style={{
                            fontSize: "10.5px",
                            fontWeight: 600,
                            color: isMine ? "rgba(255,255,255,0.8)" : "var(--cc-primary)",
                            marginBottom: "3px",
                          }}
                        >
                          {m.senderAlias} · {formatTime(m.createdAt)}
                        </div>
                      )}
                      <div style={{ fontSize: "13.5px", lineHeight: 1.45 }}>{m.content}</div>
                    </div>
                  );
                })
              )}
            </div>

            <form onSubmit={handleSendMessage} style={{ display: "flex", gap: "8px" }}>
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Write a private message..."
                maxLength={2000}
                className="panel-input"
                style={{ flex: 1 }}
              />
              <button type="submit" className="send-action-btn" disabled={!draft.trim()} aria-label="Send DM">
                <Send size={15} />
              </button>
            </form>
          </>
        )}
      </div>
    </section>
  );
}
