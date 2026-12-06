import React, { useState } from "react";
import { AlertCircle, Check, Megaphone, Pencil, Reply, SmilePlus, Trash2 } from "lucide-react";
import Avatar from "../ui/Avatar.jsx";
import Button from "../ui/Button.jsx";
import { formatTime } from "../../lib/utils.js";
import { MAX_MESSAGE_LENGTH, validateMessage } from "../../lib/validation.js";

const QUICK_EMOJIS = ["👍", "❤️", "😂", "🔥"];

export default function MessageItem({
  message,
  isOwn,
  canModerate = false,
  currentUserId,
  isLeadInGroup,
  isEditing,
  onStartEdit,
  onCancelEdit,
  onSaveEdit,
  onRequestDelete,
  onReply,
  onReact,
}) {
  const [editText, setEditText] = useState(message.content);
  const [editError, setEditError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);

  const authorName =
    message.anonymousName ||
    message.author?.anonymousName ||
    "Anonymous Student";

  const isEdited =
    message.updatedAt &&
    new Date(message.updatedAt).getTime() > new Date(message.createdAt).getTime() + 1000;

  const isAnnouncement = message.type === "announcement";
  const roleBadge =
    message.authorRole && message.authorRole !== "student" ? message.authorRole : null;

  async function handleSave() {
    const validationError = validateMessage(editText);
    if (validationError) {
      setEditError(validationError);
      return;
    }

    const trimmed = editText.trim();
    if (trimmed === message.content) {
      setEditError("");
      onCancelEdit();
      return;
    }

    setEditError("");
    setIsSaving(true);
    try {
      await onSaveEdit(message._id, trimmed);
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <article
      className={`message-group ${isOwn ? "is-own" : ""}`}
      tabIndex={0}
      aria-label={`Message from ${authorName}`}
    >
      {isLeadInGroup ? (
        <Avatar name={authorName} size={38} />
      ) : (
        <div style={{ width: "38px", flexShrink: 0 }} aria-hidden="true" />
      )}

      <div className="group-content">
        {isLeadInGroup && (
          <header className="group-header">
            <span className="author-name">{authorName}</span>
            {roleBadge && (
              <span
                style={{
                  fontSize: "10px",
                  fontWeight: 700,
                  textTransform: "uppercase",
                  padding: "1px 6px",
                  borderRadius: "999px",
                  background: "rgba(99,102,241,0.22)",
                  color: "#c3c0ff",
                  border: "1px solid rgba(195,192,255,0.28)",
                }}
              >
                {roleBadge}
              </span>
            )}
            {isOwn && <span className="tag-you">YOU</span>}
            <time className="timestamp" dateTime={message.createdAt}>
              {formatTime(message.createdAt)}
            </time>
            {isEdited && <span className="edited-flag">(edited)</span>}
          </header>
        )}

        {isEditing ? (
          <div className={`edit-editor-box ${editError ? "has-error" : ""}`}>
            <textarea
              className="edit-textarea"
              value={editText}
              onChange={(e) => {
                setEditText(e.target.value);
                if (editError) setEditError("");
              }}
              maxLength={MAX_MESSAGE_LENGTH}
              aria-label="Edit message"
              aria-invalid={editError ? "true" : "false"}
              autoFocus
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  setEditError("");
                  onCancelEdit();
                } else if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                  e.preventDefault();
                  handleSave();
                }
              }}
            />

            {editError && (
              <div className="field-error" role="alert" style={{ marginTop: "4px" }}>
                <AlertCircle size={14} aria-hidden="true" />
                <span>{editError}</span>
              </div>
            )}

            <div className="edit-button-row">
              <span className="char-counter" style={{ marginRight: "auto", alignSelf: "center" }}>
                {editText.length}/{MAX_MESSAGE_LENGTH}
              </span>
              <Button
                variant="ghost"
                onClick={() => {
                  setEditError("");
                  onCancelEdit();
                }}
                disabled={isSaving}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                onClick={handleSave}
                loading={isSaving}
                disabled={!editText.trim() || editText.length > MAX_MESSAGE_LENGTH}
                icon={Check}
              >
                Save
              </Button>
            </div>
          </div>
        ) : (
          <div
            className="message-bubble"
            style={
              isAnnouncement
                ? {
                    border: "1px solid rgba(251, 191, 36, 0.35)",
                    background: "rgba(251, 191, 36, 0.08)",
                    borderRadius: "12px",
                    padding: "10px 12px",
                  }
                : undefined
            }
          >
            {isAnnouncement && (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                  fontSize: "12px",
                  fontWeight: 700,
                  color: "#fbbf24",
                  marginBottom: "4px",
                }}
              >
                <Megaphone size={13} />
                <span>{message.announcementMeta?.title || "Campus Announcement"}</span>
              </div>
            )}

            {message.replyTo?.messageId && (
              <div
                style={{
                  fontSize: "12px",
                  padding: "4px 8px",
                  marginBottom: "6px",
                  borderLeft: "2px solid #818cf8",
                  background: "rgba(255,255,255,0.04)",
                  borderRadius: "0 6px 6px 0",
                  color: "var(--cc-text-muted, #8c89a3)",
                }}
              >
                <strong style={{ color: "#c3c0ff" }}>{message.replyTo.anonymousName}: </strong>
                <span>{message.replyTo.content}</span>
              </div>
            )}

            <p className="message-text">{message.content}</p>

            {Array.isArray(message.reactions) && message.reactions.length > 0 && (
              <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginTop: "6px" }}>
                {message.reactions.map((r) => {
                  const hasReacted = (r.users || []).includes(String(currentUserId || ""));
                  return (
                    <button
                      key={r.emoji}
                      type="button"
                      onClick={() => onReact?.(message._id, r.emoji)}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "4px",
                        padding: "2px 7px",
                        fontSize: "12px",
                        borderRadius: "999px",
                        cursor: "pointer",
                        border: hasReacted
                          ? "1px solid rgba(129,140,248,0.6)"
                          : "1px solid rgba(255,255,255,0.1)",
                        background: hasReacted
                          ? "rgba(79,70,229,0.28)"
                          : "rgba(255,255,255,0.04)",
                        color: "var(--cc-text, #ebe8f5)",
                      }}
                    >
                      <span>{r.emoji}</span>
                      <span>{r.count}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {!message.isOptimistic && (
              <div className="message-actions-bar" role="toolbar" aria-label="Message options">
                {showEmojiPicker &&
                  QUICK_EMOJIS.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      className="action-bar-btn"
                      onClick={() => {
                        onReact?.(message._id, emoji);
                        setShowEmojiPicker(false);
                      }}
                      title={`React with ${emoji}`}
                    >
                      {emoji}
                    </button>
                  ))}

                <button
                  type="button"
                  className="action-bar-btn"
                  onClick={() => setShowEmojiPicker((prev) => !prev)}
                  title="Add reaction"
                  aria-label="Add reaction"
                >
                  <SmilePlus size={14} />
                </button>

                <button
                  type="button"
                  className="action-bar-btn"
                  onClick={() => onReply?.(message)}
                  title="Reply"
                  aria-label="Reply to message"
                >
                  <Reply size={14} />
                </button>

                {isOwn && (
                  <button
                    type="button"
                    className="action-bar-btn"
                    onClick={() => {
                      setEditText(message.content);
                      setEditError("");
                      onStartEdit(message._id);
                    }}
                    title="Edit message"
                    aria-label="Edit message"
                  >
                    <Pencil size={14} />
                  </button>
                )}

                {(isOwn || canModerate) && (
                  <button
                    type="button"
                    className="action-bar-btn danger"
                    onClick={() => onRequestDelete(message)}
                    title="Delete message"
                    aria-label="Delete message"
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
