import React, { useEffect, useRef, useState } from "react";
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
  const editTextareaRef = useRef(null);

  useEffect(() => {
    const el = editTextareaRef.current;
    if (!isEditing || !el) return;
    el.style.height = "auto";
    const maxH = 360;
    el.style.height = `${Math.min(Math.max(el.scrollHeight, 24), maxH)}px`;
    el.style.overflowY = el.scrollHeight > maxH ? "auto" : "hidden";
  }, [isEditing, editText]);

  useEffect(() => {
    const el = editTextareaRef.current;
    if (!isEditing || !el) return;
    const len = el.value.length;
    el.setSelectionRange(len, len);
  }, [isEditing]);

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
              <span className={`role-badge is-${roleBadge}`}>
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
          <div
            className={`message-bubble edit-editor-box ${isAnnouncement ? "is-announcement" : ""} ${
              editError ? "has-error" : ""
            }`}
          >
            {isAnnouncement && (
              <div className="announcement-title-row">
                <div className="announcement-title">
                  <Megaphone size={13} />
                  <span>{message.announcementMeta?.title || "Campus Announcement"}</span>
                </div>
                <span className="announcement-tag">Notice</span>
              </div>
            )}

            {message.replyTo?.messageId && (
              <div className="message-reply-quote">
                <strong>{message.replyTo.anonymousName}: </strong>
                <span>{message.replyTo.content}</span>
              </div>
            )}

            <textarea
              ref={editTextareaRef}
              className="edit-textarea"
              value={editText}
              rows={1}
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
            className={`message-bubble ${isAnnouncement ? "is-announcement" : ""}`}
          >
            {isAnnouncement && (
              <div className="announcement-title-row">
                <div className="announcement-title">
                  <Megaphone size={13} />
                  <span>{message.announcementMeta?.title || "Campus Announcement"}</span>
                </div>
                <span className="announcement-tag">Notice</span>
              </div>
            )}

            {message.replyTo?.messageId && (
              <div className="message-reply-quote">
                <strong>{message.replyTo.anonymousName}: </strong>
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
                      className={`reaction-chip ${hasReacted ? "is-reacted" : ""}`}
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
