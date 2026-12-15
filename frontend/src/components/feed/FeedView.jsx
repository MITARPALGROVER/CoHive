import React, { useCallback, useEffect, useState } from "react";
import {
  ArrowBigDown,
  ArrowBigUp,
  MessageSquare,
  Plus,
  Send,
  Trash2,
} from "lucide-react";
import api, { readableError } from "../../lib/api.js";
import { formatTime } from "../../lib/utils.js";
import { useSocket } from "../../context/SocketContext.jsx";
import Avatar from "../ui/Avatar.jsx";
import Button from "../ui/Button.jsx";

export default function FeedView({ channel, user }) {
  const { socket } = useSocket();
  const [posts, setPosts] = useState([]);
  const [sort, setSort] = useState("recent");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [expandedComments, setExpandedComments] = useState({});
  const [commentDrafts, setCommentDrafts] = useState({});

  const canModerate = user?.role === "admin" || user?.role === "moderator";

  const loadPosts = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get(`/posts/${encodeURIComponent(channel)}?sort=${sort}`);
      setPosts(data.posts || []);
      setError("");
    } catch (err) {
      setError(readableError(err));
    } finally {
      setLoading(false);
    }
  }, [channel, sort]);

  useEffect(() => {
    loadPosts();
  }, [loadPosts]);

  useEffect(() => {
    if (!socket) return;

    function onPostNew(post) {
      if (post.channel !== channel) return;
      setPosts((prev) => (prev.some((p) => p._id === post._id) ? prev : [post, ...prev]));
    }
    function onPostUpdated(post) {
      if (post.channel !== channel) return;
      setPosts((prev) => prev.map((p) => (p._id === post._id ? post : p)));
    }
    function onPostDeleted({ postId, channel: ch }) {
      if (ch !== channel) return;
      setPosts((prev) => prev.filter((p) => p._id !== postId));
    }

    socket.on("post:new", onPostNew);
    socket.on("post:updated", onPostUpdated);
    socket.on("post:deleted", onPostDeleted);
    return () => {
      socket.off("post:new", onPostNew);
      socket.off("post:updated", onPostUpdated);
      socket.off("post:deleted", onPostDeleted);
    };
  }, [socket, channel]);

  async function handleCreatePost(e) {
    e.preventDefault();
    if (!content.trim() || submitting) return;
    setSubmitting(true);
    try {
      const { data } = await api.post(`/posts/${encodeURIComponent(channel)}`, {
        title: title.trim(),
        content: content.trim(),
      });
      if (data?.post) {
        setPosts((prev) => (prev.some((p) => p._id === data.post._id) ? prev : [data.post, ...prev]));
      }
      setTitle("");
      setContent("");
      setShowForm(false);
      setError("");
    } catch (err) {
      setError(readableError(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleVote(post, targetVote) {
    const nextVote = post.userVote === targetVote ? null : targetVote;
    try {
      const { data } = await api.post(`/posts/${post._id}/vote`, { vote: nextVote });
      if (data?.post) {
        setPosts((prev) => prev.map((p) => (p._id === post._id ? data.post : p)));
      }
    } catch (err) {
      setError(readableError(err));
    }
  }

  async function handleComment(e, postId) {
    e.preventDefault();
    const text = (commentDrafts[postId] || "").trim();
    if (!text) return;
    try {
      const { data } = await api.post(`/posts/${postId}/comment`, { content: text });
      if (data?.post) {
        setPosts((prev) => prev.map((p) => (p._id === postId ? data.post : p)));
      }
      setCommentDrafts((prev) => ({ ...prev, [postId]: "" }));
    } catch (err) {
      setError(readableError(err));
    }
  }

  async function handleDelete(postId) {
    try {
      await api.delete(`/posts/${postId}`);
      setPosts((prev) => prev.filter((p) => p._id !== postId));
    } catch (err) {
      setError(readableError(err));
    }
  }

  return (
    <section className="messages-scroll-area" aria-label={`#${channel} feed`} style={{ padding: "20px" }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "12px",
          flexWrap: "wrap",
          marginBottom: "16px",
        }}
      >
        <div style={{ display: "flex", gap: "6px" }}>
          {[
            { id: "recent", label: "Recent" },
            { id: "votes", label: "Top Voted" },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setSort(opt.id)}
              className={`panel-pill-btn ${sort === opt.id ? "is-active" : ""}`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <Button variant="primary" icon={Plus} onClick={() => setShowForm((prev) => !prev)}>
          {showForm ? "Close" : "New Post"}
        </Button>
      </div>

      {error && (
        <div className="alert-banner error" style={{ marginBottom: "12px" }}>
          <span>{error}</span>
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleCreatePost}
          className="panel-card"
          style={{
            borderColor: "var(--cc-border-accent)",
            padding: "16px",
            marginBottom: "18px",
            display: "grid",
            gap: "10px",
          }}
        >
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Post title (optional)"
            maxLength={160}
            className="panel-input"
          />
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder={`Share a discussion topic or feedback in #${channel} anonymously...`}
            rows={3}
            maxLength={4000}
            required
            className="panel-input"
            style={{ resize: "vertical" }}
          />
          <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
            <Button type="submit" variant="primary" loading={submitting} disabled={!content.trim()}>
              Publish Post
            </Button>
          </div>
        </form>
      )}

      {loading ? (
        <p style={{ color: "var(--cc-text-muted)" }}>Loading feed...</p>
      ) : posts.length === 0 ? (
        <div className="feed-empty-state">
          <h3>No posts in #{channel} yet</h3>
          <p>Start a structured discussion with upvotes and threaded comments.</p>
        </div>
      ) : (
        <div style={{ display: "grid", gap: "14px" }}>
          {posts.map((post) => {
            const isOwn = String(post.authorId) === String(user?._id);
            const showComments = !!expandedComments[post._id];

            return (
              <article
                key={post._id}
                className="panel-card"
                style={{ padding: "16px" }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "8px" }}>
                  <Avatar name={post.anonymousName} size={30} />
                  <div style={{ flex: 1 }}>
                    <strong style={{ fontSize: "13px", color: "var(--cc-text-strong)" }}>
                      {post.anonymousName}
                    </strong>
                    <span style={{ fontSize: "11px", color: "var(--cc-text-muted)", marginLeft: "8px" }}>
                      {formatTime(post.createdAt)}
                    </span>
                  </div>
                  {(isOwn || canModerate) && (
                    <button
                      type="button"
                      className="action-bar-btn danger"
                      onClick={() => handleDelete(post._id)}
                      title="Delete post"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>

                {post.title && (
                  <h3 style={{ margin: "0 0 6px 0", fontSize: "15px", color: "var(--cc-text-strong)" }}>
                    {post.title}
                  </h3>
                )}
                <p style={{ margin: "0 0 12px 0", color: "var(--cc-text-secondary)", whiteSpace: "pre-wrap" }}>
                  {post.content}
                </p>

                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <button
                    type="button"
                    onClick={() => handleVote(post, "up")}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "4px",
                      padding: "4px 9px",
                      borderRadius: "8px",
                      cursor: "pointer",
                      border: post.userVote === "up" ? "1px solid var(--cc-emerald-border)" : "1px solid var(--cc-border)",
                      background: post.userVote === "up" ? "var(--cc-emerald-bg)" : "var(--cc-surface-soft)",
                      color: post.userVote === "up" ? "var(--cc-emerald)" : "var(--cc-text-muted)",
                    }}
                  >
                    <ArrowBigUp size={16} />
                    <span>{post.upvotesCount}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleVote(post, "down")}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "4px",
                      padding: "4px 9px",
                      borderRadius: "8px",
                      cursor: "pointer",
                      border: post.userVote === "down" ? "1px solid var(--cc-danger-border)" : "1px solid var(--cc-border)",
                      background: post.userVote === "down" ? "var(--cc-danger-bg)" : "var(--cc-surface-soft)",
                      color: post.userVote === "down" ? "var(--cc-danger)" : "var(--cc-text-muted)",
                    }}
                  >
                    <ArrowBigDown size={16} />
                    <span>{post.downvotesCount}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setExpandedComments((prev) => ({ ...prev, [post._id]: !prev[post._id] }))
                    }
                    className="panel-pill-btn"
                  >
                    <MessageSquare size={14} />
                    <span>{(post.comments || []).length} Comments</span>
                  </button>
                </div>

                {showComments && (
                  <div style={{ marginTop: "12px", paddingTop: "12px", borderTop: "1px solid var(--cc-border)" }}>
                    <div style={{ display: "grid", gap: "8px", marginBottom: "10px" }}>
                      {(post.comments || []).map((c) => (
                        <div
                          key={c._id}
                          style={{
                            padding: "8px 10px",
                            borderRadius: "8px",
                            background: "var(--cc-surface-soft)",
                            border: "1px solid var(--cc-border)",
                            fontSize: "13px",
                          }}
                        >
                          <strong style={{ color: "var(--cc-primary)" }}>{c.anonymousName}</strong>{" "}
                          <span style={{ fontSize: "11px", color: "var(--cc-text-muted)" }}>
                            {formatTime(c.createdAt)}
                          </span>
                          <p style={{ margin: "4px 0 0 0", color: "var(--cc-text)" }}>{c.content}</p>
                        </div>
                      ))}
                    </div>

                    <form onSubmit={(e) => handleComment(e, post._id)} style={{ display: "flex", gap: "8px" }}>
                      <input
                        type="text"
                        value={commentDrafts[post._id] || ""}
                        onChange={(e) =>
                          setCommentDrafts((prev) => ({ ...prev, [post._id]: e.target.value }))
                        }
                        placeholder="Write a comment..."
                        maxLength={1000}
                        className="panel-input"
                        style={{ flex: 1, fontSize: "13px" }}
                      />
                      <button type="submit" className="send-action-btn" aria-label="Post comment">
                        <Send size={14} />
                      </button>
                    </form>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
