import { useCallback, useRef, useState } from 'react';
import {
  Check,
  CheckCheck,
  Clock,
  Reply,
  Forward,
  Copy,
  Pencil,
  Trash2,
  Pin,
  PinOff,
  MoreHorizontal,
  SmilePlus,
  FileText,
  Download,
  AlertCircle,
  RotateCcw,
} from 'lucide-react';
import { useChat } from '../../context/ChatContext';
import { useAuth } from '../../context/AuthContext';
import Avatar from '../common/Avatar';
import { fileUrl } from '../../api/client';
import { formatTime, formatFileSize, cn } from '../../utils/format';
import { scrollToMessage } from '../../utils/scroll';
import ImageViewer from './modals/ImageViewer';

const QUICK_REACTIONS = ['❤️', '😂', '👍', '😮', '😢', '🔥'];

const fileIconFor = (name = '') => {
  const ext = name.split('.').pop()?.toLowerCase();
  if (['pdf'].includes(ext)) return '📕';
  if (['doc', 'docx'].includes(ext)) return '📘';
  if (['xls', 'xlsx', 'csv'].includes(ext)) return '📗';
  if (['ppt', 'pptx'].includes(ext)) return '📙';
  if (['zip', 'rar', '7z'].includes(ext)) return '🗜️';
  if (['mp3', 'wav', 'ogg'].includes(ext)) return '🎵';
  if (['mp4', 'webm', 'mov'].includes(ext)) return '🎬';
  return '📄';
};

/**
 * A single chat message: bubbles for text/image/file, system pills,
 * reactions, reply quotes, forwarding, editing & read receipts.
 */
export default function MessageBubble({
  message,
  mine,
  grouped,
  isGroupChat,
  showSender,
  conversation,
  myId,
  reactionPickerOpen,
  onToggleReactionPicker,
  onCloseReactionPicker,
}) {
  const {
    setReplyTo,
    editing,
    setEditing,
    deleteMessage,
    reactToMessage,
    pinMessage,
    retryMessage,
    editMessage,
    forwardMessage,
    conversations,
    getConversationName,
    isAdminOf,
  } = useChat();
  const { user } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [viewerSrc, setViewerSrc] = useState(null);
  // Set when the image fails to load (e.g. legacy files lost on the old
  // ephemeral Vercel filesystem) — shows a graceful pill instead of a
  // broken-image icon and endless net::ERR console spam.
  const [imgBroken, setImgBroken] = useState(false);
  // Floating UI flips below the bubble when there is no room above it
  const rowRef = useRef(null);
  const [barBelow, setBarBelow] = useState(false);
  const [menuBelow, setMenuBelow] = useState(false);

  /** Measures the row against the chat scroll container; flips the reaction
   *  toolbar (and the actions menu) below the bubble when the top edge of
   *  the chat is too close, so nothing gets clipped or overlaps wrongly. */
  const placeReactionBar = useCallback(() => {
    const row = rowRef.current;
    const scroller = row?.closest('.message-scroll');
    if (!row || !scroller) return;
    const r = row.getBoundingClientRect();
    const s = scroller.getBoundingClientRect();
    const spaceAbove = r.top - s.top;
    const spaceBelow = s.bottom - r.bottom;
    setBarBelow((prev) => {
      const next = spaceAbove < 50 && spaceBelow > spaceAbove; // toolbar ~36px
      return next === prev ? prev : next;
    });
    setMenuBelow((prev) => {
      const next = spaceAbove < 270 && spaceBelow > 290; // menu ≈ 260px tall
      return next === prev ? prev : next;
    });
  }, []);

  const isSystem = message.type === 'system';
  const deleted = Boolean(message.deletedAt);
  const isEditing = editing?._id === message._id;

  if (isSystem) {
    return (
      <div className="system-message" data-mid={message._id}>
        <span>{message.content}</span>
        <time>{formatTime(message.createdAt)}</time>
      </div>
    );
  }

  const reactionsByEmoji = (message.reactions || []).reduce((acc, r) => {
    const key = r.emoji;
    acc[key] = acc[key] || { count: 0, mine: false };
    acc[key].count += 1;
    if (String(r.user) === String(myId) || String(r.user?._id || r.user) === String(myId)) acc[key].mine = true;
    return acc;
  }, {});

  // Read receipts: everyone else has read past this message
  const others = (conversation?.participants || []).filter((p) => String(p.user?._id || p.user) !== String(myId));
  const allRead =
    mine &&
    !message.pending &&
    others.length > 0 &&
    others.every((p) => p.lastReadAt && new Date(p.lastReadAt) >= new Date(message.createdAt));

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content || '');
      toastCopied();
    } catch (err) {
      /* clipboard unavailable */
    }
  };
  const toastCopied = () => {
    import('react-hot-toast').then(({ default: toast }) => toast.success('Copied to clipboard'));
  };

  const renderContent = () => {
    if (deleted) {
      return <p className="deleted-text">This message was deleted</p>;
    }
    return (
      <>
        {message.forwardedFrom && (
          <div className="forwarded-label">
            <Forward size={11} /> Forwarded
            {message.forwardedFrom.fullName ? ` from ${message.forwardedFrom.fullName}` : ''}
          </div>
        )}
        {message.replyTo && !message.replyTo.deletedAt && (
          <button
            type="button"
            className="reply-quote"
            onClick={() => {
              const ok = scrollToMessage(message.replyTo._id);
              if (!ok) {
                import('react-hot-toast').then(({ default: toast }) =>
                  toast('Scroll up to load that message first', { icon: '⬆️' })
                );
              }
            }}
          >
            <strong>{message.replyTo.sender?.fullName || 'Message'}</strong>
            <span>
              {message.replyTo.type === 'image'
                ? '📷 Photo'
                : message.replyTo.type === 'file'
                  ? `📎 ${message.replyTo.attachment?.name || 'File'}`
                  : message.replyTo.content?.slice(0, 120)}
            </span>
          </button>
        )}

        {message.type === 'image' && message.attachment?.url ? (
          imgBroken ? (
            <span className="image-unavailable">
              <AlertCircle size={15} /> Photo no longer available
            </span>
          ) : (
            <button type="button" className="bubble-image" onClick={() => setViewerSrc(message.attachment.url)}>
              <img
                src={fileUrl(message.attachment.url)}
                alt={message.attachment.name || 'image'}
                loading="lazy"
                onError={() => setImgBroken(true)}
              />
            </button>
          )
        ) : null}

        {message.type === 'file' && message.attachment?.url ? (
          <a
            className="bubble-file"
            href={fileUrl(message.attachment.url)}
            download={message.attachment.name}
            target="_blank"
            rel="noreferrer"
          >
            <span className="file-icon">{fileIconFor(message.attachment.name)}</span>
            <span className="file-meta">
              <strong>{message.attachment.name}</strong>
              <small>{formatFileSize(message.attachment.size)}</small>
            </span>
            <Download size={16} className="file-download" />
          </a>
        ) : null}

        {message.content ? (
          isEditing ? null : (
            <p className="bubble-text">
              {highlightMentions(message.content, user?.username)}
            </p>
          )
        ) : null}

        {isEditing && (
          <div className="edit-inline">
            <textarea
              defaultValue={message.content}
              autoFocus
              rows={2}
              maxLength={4000}
              id={`edit-area-${message._id}`}
            />
            <div className="edit-inline-actions">
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setEditing(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  const value = document.getElementById(`edit-area-${message._id}`).value.trim();
                  if (value) editMessage(message, value);
                }}
              >
                Save
              </button>
            </div>
          </div>
        )}
      </>
    );
  };

  const canEdit = mine && !deleted && message.type !== 'system' && message._id;
  const canDelete = (mine || isAdminOf(conversation)) && !deleted && message._id;

  return (
    <div
      ref={rowRef}
      className={cn(
        'message-row',
        mine ? 'mine' : 'other',
        grouped ? 'grouped' : '',
        menuBelow ? 'menu-below' : ''
      )}
      data-mid={message._id}
      onPointerEnter={placeReactionBar}
      onFocusCapture={placeReactionBar}
    >
      {!mine && isGroupChat ? (
        grouped ? (
          <span className="avatar-spacer" />
        ) : (
          <Avatar
            src={message.sender?.avatar}
            name={message.sender?.fullName || '?'}
            id={message.sender?._id}
            size={30}
            className="msg-avatar"
          />
        )
      ) : null}

      <div className={cn('bubble-wrap', mine ? 'mine' : '')}>
        {showSender && !grouped && (
          <strong className="sender-name">{message.sender?.fullName}</strong>
        )}

        {/* Bubble + action buttons share one flex row: the buttons always sit
            BESIDE the bubble (right for received, left for sent), so they can
            never cover the timestamp inside it — on any screen size. */}
        <div className="bubble-row">
        <div
          className={cn(
            'bubble',
            mine ? 'mine' : '',
            deleted ? 'deleted' : '',
            message.failed ? 'failed' : '',
            message.pending ? 'pending' : ''
          )}
        >
          {renderContent()}

          <span className="bubble-meta">
            {message.pinned ? <Pin size={11} className="pin-flag" /> : null}
            {message.editedAt ? <em>edited</em> : null}
            <time>{formatTime(message.createdAt)}</time>
            {mine ? (
              message.failed ? (
                <span className="meta-fail" title="Failed to send">
                  <AlertCircle size={13} />
                </span>
              ) : message.pending ? (
                <Clock size={12} className="meta-clock" />
              ) : allRead ? (
                <CheckCheck size={13} className="meta-read" />
              ) : (
                <Check size={12} className="meta-sent" />
              )
            ) : null}
          </span>

          {message.failed && (
            <button type="button" className="retry-btn" onClick={() => retryMessage(message)} title="Retry">
              <RotateCcw size={13} /> Retry
            </button>
          )}
        </div>

        {/* Actions: reaction picker + menu triggers (mutually exclusive) */}
        {!deleted && (
            <div className="bubble-actions">
              <button
                type="button"
                className="bubble-action-btn"
                onClick={() => {
                  setMenuOpen(false);
                  onToggleReactionPicker();
                }}
                aria-label="React to message"
              >
                <SmilePlus size={15} />
              </button>
              <button
                type="button"
                className="bubble-action-btn"
                onClick={() => {
                  onCloseReactionPicker();
                  setMenuOpen((v) => !v);
                }}
                aria-label="Message actions"
              >
                <MoreHorizontal size={15} />
              </button>
            </div>
          )}
          {menuOpen && (
                <>
                  <div className="dropdown-backdrop bubble-menu-backdrop" onClick={() => setMenuOpen(false)} />
                  <div className="bubble-menu">
                    <button type="button" className="dropdown-item" onClick={() => { setMenuOpen(false); setReplyTo(message); }}>
                      <Reply size={15} /> Reply
                    </button>
                    {message.content ? (
                      <button type="button" className="dropdown-item" onClick={() => { setMenuOpen(false); handleCopy(); }}>
                        <Copy size={15} /> Copy text
                      </button>
                    ) : null}
                    <button
                      type="button"
                      className="dropdown-item"
                      onClick={() => {
                        setMenuOpen(false);
                        import('react-hot-toast').then(({ default: toast }) => {
                          toast(
                            (t) => (
                              <ForwardToast
                                message={message}
                                toastId={t.id}
                                conversations={conversations}
                                getConversationName={getConversationName}
                                onForward={(ids) => forwardMessage(message, ids)}
                              />
                            ),
                            { duration: 9000 }
                          );
                        });
                      }}
                    >
                      <Forward size={15} /> Forward
                    </button>
                    <button type="button" className="dropdown-item" onClick={() => { setMenuOpen(false); message._id && pinMessage(message); }}>
                      {message.pinned ? <PinOff size={15} /> : <Pin size={15} />} {message.pinned ? 'Unpin' : 'Pin'}
                    </button>
                    {canEdit && message.type === 'text' ? (
                      <button type="button" className="dropdown-item" onClick={() => { setMenuOpen(false); setEditing(message); }}>
                        <Pencil size={15} /> Edit
                      </button>
                    ) : null}
                    {canDelete ? (
                      <>
                        {mine && (
                          <button
                            type="button"
                            className="dropdown-item danger"
                            onClick={() => { setMenuOpen(false); deleteMessage(message, 'me'); }}
                          >
                            <Trash2 size={15} /> Delete for me
                          </button>
                        )}
                        <button
                          type="button"
                          className="dropdown-item danger"
                          onClick={() => { setMenuOpen(false); deleteMessage(message, 'everyone'); }}
                        >
                          <Trash2 size={15} /> Delete for everyone
                        </button>
                      </>
                    ) : (
                      <button type="button" className="dropdown-item danger" onClick={() => { setMenuOpen(false); deleteMessage(message, 'me'); }}>
                        <Trash2 size={15} /> Delete for me
                      </button>
                    )}
                  </div>
                </>
              )}
        </div>

      {/* Quick reactions — fully hidden by default. Desktop: reveals on
            hover; every platform: opens via the 😊 button for THIS message
            only (message-specific state), closes on outside click / after
            selecting an emoji. */}
        {reactionPickerOpen && (
          <div className="dropdown-backdrop reaction-picker-backdrop" onClick={onCloseReactionPicker} />
        )}
        {!deleted && (
          <div
            className={cn(
              'quick-reactions',
              mine ? 'mine' : 'other',
              barBelow ? 'below' : '',
              reactionPickerOpen ? 'open' : ''
            )}
          >
            {QUICK_REACTIONS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => {
                  onCloseReactionPicker();
                  message._id && reactToMessage(message, emoji);
                }}
                aria-label={`React ${emoji}`}
              >
                {emoji}
              </button>
            ))}
          </div>
        )}

        {/* Reaction chips */}
        {Object.keys(reactionsByEmoji).length > 0 && (
          <div className={cn('reaction-chips', mine ? 'mine' : '')}>
            {Object.entries(reactionsByEmoji).map(([emoji, { count, mine: mineReaction }]) => (
              <button
                key={emoji}
                type="button"
                className={mineReaction ? 'chip active' : 'chip'}
                onClick={() => message._id && reactToMessage(message, emoji)}
              >
                {emoji} {count > 1 ? count : ''}
              </button>
            ))}
          </div>
        )}
      </div>

      {viewerSrc && <ImageViewer src={fileUrl(viewerSrc)} onClose={() => setViewerSrc(null)} />}
    </div>
  );
}

/** Highlights @username mentions aimed at the current user. */
function highlightMentions(content, myUsername) {
  if (!content) return null;
  const parts = content.split(/(@[a-zA-Z0-9_.]+)/g);
  return parts.map((part, i) => {
    if (/^@[a-zA-Z0-9_.]+$/.test(part) && myUsername && part.slice(1).toLowerCase() === myUsername.toLowerCase()) {
      return (
        <mark key={i} className="mention">
          {part}
        </mark>
      );
    }
    return <span key={i}>{part}</span>;
  });
}

// Toast-rendered forward picker — receives everything as props because the
// Toaster portal renders outside the ChatProvider tree.
function ForwardToast({ toastId, conversations, getConversationName, onForward }) {
  const [selected, setSelected] = useState([]);

  const toggle = (id) => setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  return (
    <div className="forward-toast">
      <strong>Forward message to…</strong>
      <div className="forward-toast-list">
        {conversations.map((c) => (
          <button
            key={c._id}
            type="button"
            className={selected.includes(c._id) ? 'selected' : ''}
            onClick={() => toggle(c._id)}
          >
            {getConversationName(c)}
          </button>
        ))}
        {conversations.length === 0 && <span className="forward-empty">No other conversations yet</span>}
      </div>
      <div className="forward-toast-actions">
        <button
          type="button"
          className="btn btn-primary btn-sm"
          disabled={!selected.length}
          onClick={() => {
            onForward(selected);
            import('react-hot-toast').then(({ default: toast }) => toast.dismiss(toastId));
          }}
        >
          Forward ({selected.length})
        </button>
      </div>
    </div>
  );
}
