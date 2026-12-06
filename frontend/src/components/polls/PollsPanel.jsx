import React, { useCallback, useEffect, useState } from "react";
import { BarChart3, CheckCircle2, Plus, Trash2 } from "lucide-react";
import api, { readableError } from "../../lib/api.js";
import { formatTime } from "../../lib/utils.js";
import { useSocket } from "../../context/SocketContext.jsx";
import Button from "../ui/Button.jsx";

export default function PollsPanel({ channel, user }) {
  const { socket } = useSocket();
  const [polls, setPolls] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [showCreate, setShowCreate] = useState(false);
  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState(["", ""]);
  const [submitting, setSubmitting] = useState(false);

  const canCreatePoll = ["teacher", "moderator", "admin"].includes(user?.role);

  const loadPolls = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get(`/polls/${encodeURIComponent(channel)}`);
      setPolls(data.polls || []);
      setError("");
    } catch (err) {
      setError(readableError(err));
    } finally {
      setLoading(false);
    }
  }, [channel]);

  useEffect(() => {
    loadPolls();
  }, [loadPolls]);

  useEffect(() => {
    if (!socket) return;

    function onPollNew(poll) {
      if (poll.channel !== channel) return;
      setPolls((prev) => (prev.some((p) => p._id === poll._id) ? prev : [poll, ...prev]));
    }
    function onPollUpdated(poll) {
      if (poll.channel !== channel) return;
      setPolls((prev) => prev.map((p) => (p._id === poll._id ? poll : p)));
    }
    function onPollDeleted({ pollId, channel: ch }) {
      if (ch !== channel) return;
      setPolls((prev) => prev.filter((p) => p._id !== pollId));
    }

    socket.on("poll:new", onPollNew);
    socket.on("poll:updated", onPollUpdated);
    socket.on("poll:deleted", onPollDeleted);
    return () => {
      socket.off("poll:new", onPollNew);
      socket.off("poll:updated", onPollUpdated);
      socket.off("poll:deleted", onPollDeleted);
    };
  }, [socket, channel]);

  async function handleCreatePoll(e) {
    e.preventDefault();
    const cleanOptions = options.map((o) => o.trim()).filter(Boolean);
    if (!question.trim() || cleanOptions.length < 2 || submitting) return;
    setSubmitting(true);
    try {
      const { data } = await api.post(`/polls/${encodeURIComponent(channel)}`, {
        question: question.trim(),
        options: cleanOptions,
      });
      if (data?.poll) {
        setPolls((prev) => (prev.some((p) => p._id === data.poll._id) ? prev : [data.poll, ...prev]));
      }
      setQuestion("");
      setOptions(["", ""]);
      setShowCreate(false);
      setError("");
    } catch (err) {
      setError(readableError(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleVote(pollId, optionIndex) {
    try {
      const { data } = await api.post(`/polls/${pollId}/vote`, { optionIndex });
      if (data?.poll) {
        setPolls((prev) => prev.map((p) => (p._id === pollId ? data.poll : p)));
      }
    } catch (err) {
      setError(readableError(err));
    }
  }

  async function handleDelete(pollId) {
    try {
      await api.delete(`/polls/${pollId}`);
      setPolls((prev) => prev.filter((p) => p._id !== pollId));
    } catch (err) {
      setError(readableError(err));
    }
  }

  return (
    <section className="messages-scroll-area" aria-label={`#${channel} polls`} style={{ padding: "20px" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "16px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <BarChart3 size={18} color="#c3c0ff" />
          <h2 style={{ margin: 0, fontSize: "16px" }}>Live Polls in #{channel}</h2>
        </div>
        {canCreatePoll && (
          <Button variant="primary" icon={Plus} onClick={() => setShowCreate((prev) => !prev)}>
            {showCreate ? "Close" : "Create Poll"}
          </Button>
        )}
      </div>

      {error && (
        <div className="alert-banner error" style={{ marginBottom: "12px" }}>
          <span>{error}</span>
        </div>
      )}

      {showCreate && canCreatePoll && (
        <form
          onSubmit={handleCreatePoll}
          style={{
            background: "var(--cc-surface, #181728)",
            border: "1px solid rgba(195,192,255,0.2)",
            borderRadius: "14px",
            padding: "16px",
            marginBottom: "18px",
            display: "grid",
            gap: "10px",
          }}
        >
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask a poll question..."
            maxLength={300}
            required
            style={{
              padding: "9px 12px",
              borderRadius: "8px",
              border: "1px solid rgba(255,255,255,0.1)",
              background: "rgba(255,255,255,0.04)",
              color: "#fff",
              outline: "none",
            }}
          />

          {options.map((opt, idx) => (
            <input
              key={idx}
              type="text"
              value={opt}
              onChange={(e) =>
                setOptions((prev) => prev.map((item, i) => (i === idx ? e.target.value : item)))
              }
              placeholder={`Option ${idx + 1}`}
              maxLength={160}
              required={idx < 2}
              style={{
                padding: "8px 12px",
                borderRadius: "8px",
                border: "1px solid rgba(255,255,255,0.1)",
                background: "rgba(255,255,255,0.04)",
                color: "#fff",
                outline: "none",
              }}
            />
          ))}

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            {options.length < 6 ? (
              <Button
                type="button"
                variant="ghost"
                onClick={() => setOptions((prev) => [...prev, ""])}
              >
                + Add Option
              </Button>
            ) : (
              <span />
            )}
            <Button type="submit" variant="primary" loading={submitting}>
              Launch Poll
            </Button>
          </div>
        </form>
      )}

      {loading ? (
        <p style={{ color: "var(--cc-text-muted, #8c89a3)" }}>Loading polls...</p>
      ) : polls.length === 0 ? (
        <div className="feed-empty-state">
          <h3>No polls in #{channel} yet</h3>
          <p>{canCreatePoll ? "Create a poll to gather instant anonymous feedback." : "Teachers & admins can launch live polls here."}</p>
        </div>
      ) : (
        <div style={{ display: "grid", gap: "14px" }}>
          {polls.map((poll) => {
            const canDelete = user?.role === "admin" || String(poll.authorId) === String(user?._id);

            return (
              <article
                key={poll._id}
                style={{
                  background: "var(--cc-surface, #181728)",
                  border: "1px solid rgba(255,255,255,0.08)",
                  borderRadius: "14px",
                  padding: "16px",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "8px" }}>
                  <div>
                    <h3 style={{ margin: "0 0 4px 0", fontSize: "15px" }}>{poll.question}</h3>
                    <span style={{ fontSize: "11px", color: "var(--cc-text-muted, #8c89a3)" }}>
                      By {poll.anonymousName} · {poll.totalVotes} vote{poll.totalVotes === 1 ? "" : "s"} ·{" "}
                      {formatTime(poll.createdAt)}
                    </span>
                  </div>
                  {canDelete && (
                    <button
                      type="button"
                      className="action-bar-btn danger"
                      onClick={() => handleDelete(poll._id)}
                      title="Delete poll"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>

                <div style={{ display: "grid", gap: "8px", marginTop: "12px" }}>
                  {poll.options.map((opt, idx) => {
                    const pct = poll.totalVotes > 0 ? Math.round((opt.votesCount / poll.totalVotes) * 100) : 0;
                    const isSelected = poll.userOptionIndex === idx;

                    return (
                      <button
                        key={opt._id || idx}
                        type="button"
                        disabled={poll.isClosed}
                        onClick={() => handleVote(poll._id, idx)}
                        style={{
                          position: "relative",
                          overflow: "hidden",
                          textAlign: "left",
                          padding: "10px 12px",
                          borderRadius: "10px",
                          border: isSelected
                            ? "1px solid rgba(129,140,248,0.65)"
                            : "1px solid rgba(255,255,255,0.09)",
                          background: "rgba(255,255,255,0.03)",
                          color: "#fff",
                          cursor: poll.isClosed ? "default" : "pointer",
                        }}
                      >
                        <div
                          style={{
                            position: "absolute",
                            inset: 0,
                            width: `${pct}%`,
                            background: isSelected ? "rgba(79,70,229,0.32)" : "rgba(255,255,255,0.06)",
                            transition: "width 250ms ease",
                            pointerEvents: "none",
                          }}
                        />
                        <div
                          style={{
                            position: "relative",
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            fontSize: "13px",
                          }}
                        >
                          <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                            {isSelected && <CheckCircle2 size={14} color="#818cf8" />}
                            <span>{opt.text}</span>
                          </span>
                          <span style={{ fontWeight: 600, color: "#c3c0ff" }}>{pct}%</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
