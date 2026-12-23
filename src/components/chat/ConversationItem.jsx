import { useState } from 'react';
import { MoreVertical, Check, CheckCheck, Trash2, Eraser, Users, Globe } from 'lucide-react';
import Avatar from '../common/Avatar';
import { useChat } from '../../context/ChatContext';
import { formatChatListTime } from '../../utils/format';
import ConfirmDialog from '../common/ConfirmDialog';

/**
 * One row in the conversation list — supports regular conversations
 * and raw user search results ("start a chat").
 */
export default function ConversationItem({
  conversation,
  user,
  isUserResult = false,
  active = false,
  onClick,
  partner = null,
  online = false,
  myId,
}) {
  const { clearChatHistory, deleteConversation } = useChat();
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirm, setConfirm] = useState(null); // 'clear' | 'delete'

  // ---- People search result ----
  if (isUserResult) {
    return (
      <button type="button" className={`conversation-item ${active ? 'active' : ''}`} onClick={onClick}>
        <Avatar src={user.avatar} name={user.fullName} id={user._id} size={44} online={Boolean(user.isOnline)} />
        <span className="conversation-item-body">
          <strong className="conversation-item-name">{user.fullName}</strong>
          <small className="conversation-item-preview">@{user.username}</small>
        </span>
        <span className="conversation-item-end">
          <span className="start-chat-hint">chat</span>
        </span>
      </button>
    );
  }

  // ---- Conversation row ----
  const isGlobalConv = Boolean(conversation.isGlobal);
  const isGroup = conversation.type === 'group';
  const name = isGlobalConv
    ? conversation.name || 'Global Chat'
    : isGroup
      ? conversation.name || 'Group'
      : partner?.fullName || partner?.username || 'Direct chat';
  const avatarSrc = isGlobalConv ? '' : isGroup ? conversation.avatar : partner?.avatar;
  const last = conversation.lastMessage;
  const unread = conversation.myUnread || 0;
  const lastFromMe = last && String(last.sender) === String(myId);
  const showNames = isGroup || isGlobalConv;

  let preview = 'No messages yet';
  if (last) {
    const prefix = showNames && !lastFromMe ? '' : lastFromMe ? 'You: ' : '';
    preview = `${prefix}${last.preview || (last.type === 'image' ? '📷 Photo' : last.type === 'file' ? '📎 File' : 'Message')}`;
    if (showNames && !lastFromMe && last.preview) {
      const sender = conversation.participants?.find((p) => String(p.user?._id) === String(last.sender));
      preview = `${sender?.user?.fullName?.split(' ')[0] || 'Someone'}: ${last.preview}`;
    }
  }

  return (
    <>
      <button
        type="button"
        className={`conversation-item ${active ? 'active' : ''} ${unread > 0 ? 'has-unread' : ''}`}
        onClick={onClick}
      >
        <Avatar
          src={avatarSrc}
          name={name}
          id={conversation._id}
          size={44}
          icon={isGlobalConv ? <Globe /> : null}
          online={isGlobalConv || isGroup ? null : online}
        />
        <span className="conversation-item-body">
          <strong className="conversation-item-name">
            {(isGroup || isGlobalConv) && (
              isGlobalConv ? <Globe size={12} className="group-ico" /> : <Users size={12} className="group-ico" />
            )}
            {name}
          </strong>
          <small className="conversation-item-preview">{preview}</small>
        </span>
        <span className="conversation-item-end">
          <small className="conversation-item-time">{formatChatListTime(last?.createdAt || conversation.updatedAt)}</small>
          {unread > 0 ? (
            <span className="unread-badge">{unread > 99 ? '99+' : unread}</span>
          ) : lastFromMe ? (
            <span className="list-ticks">
              <CheckCheck size={13} />
            </span>
          ) : null}
          {!isGlobalConv && (
            <span
              className="conversation-item-menu"
              role="button"
              tabIndex={0}
              aria-label="Conversation options"
              onClick={(e) => {
                e.stopPropagation();
                setMenuOpen((v) => !v);
              }}
              onKeyDown={(e) => e.key === 'Enter' && setMenuOpen((v) => !v)}
            >
              <MoreVertical size={15} />
            </span>
          )}
        </span>
        {menuOpen && !isGlobalConv && (
          <>
            <div className="dropdown-backdrop inset-item" onClick={(e) => { e.stopPropagation(); setMenuOpen(false); }} />
            <div className="dropdown-menu item-menu" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                className="dropdown-item"
                onClick={() => {
                  setMenuOpen(false);
                  setConfirm('clear');
                }}
              >
                <Eraser size={15} /> Clear history
              </button>
              <button
                type="button"
                className="dropdown-item danger"
                onClick={() => {
                  setMenuOpen(false);
                  setConfirm('delete');
                }}
              >
                <Trash2 size={15} /> Delete conversation
              </button>
            </div>
          </>
        )}
      </button>

      <ConfirmDialog
        open={confirm === 'clear'}
        onClose={() => setConfirm(null)}
        onConfirm={async () => {
          await clearChatHistory(conversation._id);
          setConfirm(null);
        }}
        title="Clear chat history?"
        message="All messages in this conversation will be removed for every member. The conversation itself stays."
        confirmText="Clear history"
      />
      <ConfirmDialog
        open={confirm === 'delete'}
        onClose={() => setConfirm(null)}
        onConfirm={async () => {
          await deleteConversation(conversation._id);
          setConfirm(null);
        }}
        title="Delete conversation?"
        message={`This permanently deletes "${name}" and its entire message history for every member.`}
        confirmText="Delete"
      />
    </>
  );
}
