import { useState } from 'react';
import {
  ArrowLeft,
  MoreVertical,
  PanelRight,
  Trash2,
  Eraser,
  UserRound,
  Settings2,
  LogOut,
  Users,
  Globe,
} from 'lucide-react';
import { useChat } from '../../context/ChatContext';
import { useAuth } from '../../context/AuthContext';
import Avatar from '../common/Avatar';
import EmptyState from '../common/EmptyState';
import MessageList from './MessageList';
import MessageInput from './MessageInput';
import TypingIndicator from './TypingIndicator';
import ConfirmDialog from '../common/ConfirmDialog';
import ProfileModal from './modals/ProfileModal';
import GroupSettingsModal from './modals/GroupSettingsModal';

/**
 * Middle column: active conversation header, messages, typing indicator,
 * and composer. On mobile it takes over the whole screen (with a back
 * button to return to the list).
 */
export default function ChatWindow() {
  const {
    activeConversation,
    closeConversation,
    getPartner,
    onlineUsers,
    lastSeenMap,
    typingUsers,
    rightPanelOpen,
    setRightPanelOpen,
    clearChatHistory,
    deleteConversation,
    leaveGroup,
  } = useChat();
  const { user } = useAuth();

  const [menuOpen, setMenuOpen] = useState(false);
  const [confirm, setConfirm] = useState(null);
  const [showProfile, setShowProfile] = useState(false);
  const [showGroupSettings, setShowGroupSettings] = useState(false);

  if (!activeConversation) {
    return (
      <section className="chat-window empty-chat">
        <EmptyState
          icon={
            <svg viewBox="0 0 64 64" width="72" height="72" aria-hidden="true">
              <defs>
                <linearGradient id="chat-empty-g" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0" stopColor="#6366f1" />
                  <stop offset="1" stopColor="#a855f7" />
                </linearGradient>
              </defs>
              <rect width="64" height="64" rx="18" fill="url(#chat-empty-g)" opacity="0.16" />
              <path
                d="M18 24c0-2.2 1.8-4 4-4h20c2.2 0 4 1.8 4 4v12c0 2.2-1.8 4-4 4H30l-8 7v-7h-2c-2.2 0-4-1.8-4-4V24z"
                fill="url(#chat-empty-g)"
              />
            </svg>
          }
          title="Select a conversation"
          description="Pick a chat from the list, search for people to start a new conversation, or create a group."
        />
      </section>
    );
  }

  const conv = activeConversation;
  const isGroup = conv.type === 'group';
  const isGlobalChat = Boolean(conv.isGlobal);
  const isGroupLike = isGroup || isGlobalChat;
  const partner = getPartner(conv);
  const partnerId = String(partner?._id || '');
  const name = isGlobalChat ? conv.name || 'Global Chat' : isGroup ? conv.name || 'Group' : partner?.fullName || 'Direct chat';

  // --- status line (online / typing / last seen / members) ---
  const typingNames = Object.values(typingUsers).map((u) => u.fullName?.split(' ')[0] || 'Someone');
  let statusLine;
  if (typingNames.length === 1) statusLine = `${typingNames[0]} is typing…`;
  else if (typingNames.length > 1) statusLine = `${typingNames.slice(0, 2).join(' & ')} are typing…`;
  else if (isGroupLike) {
    const total = conv.participants?.length || 0;
    const onlineCount = (conv.participants || []).filter(
      (p) => onlineUsers.has(String(p.user?._id || p.user)) || p.user?.isOnline
    ).length;
    statusLine = `${total.toLocaleString()} member${total !== 1 ? 's' : ''}${onlineCount ? ` · ${onlineCount} online` : ''}`;
  } else {
    const isOnline = onlineUsers.has(partnerId) || partner?.isOnline;
    statusLine = isOnline
      ? 'online'
      : partner?.hideOnlineStatus
        ? 'last seen hidden'
        : formatStatus(lastSeenMap[partnerId] || partner?.lastSeen);
  }

  return (
    <section className="chat-window">
      <header className="chat-header">
        <button type="button" className="icon-btn back-btn" onClick={closeConversation} aria-label="Back to conversations">
          <ArrowLeft size={19} />
        </button>
        <button
          type="button"
          className="chat-header-user"
          onClick={() => (isGlobalChat ? setRightPanelOpen(true) : isGroup ? setShowGroupSettings(true) : setShowProfile(true))}
        >
          {isGroupLike ? (
            <Avatar src={isGlobalChat ? '' : conv.avatar} name={name} id={conv._id} size={40} icon={isGlobalChat ? <Globe /> : null} />
          ) : (
            <Avatar src={partner?.avatar} name={name} id={partner?._id} size={40} online={onlineUsers.has(partnerId) || partner?.isOnline} />
          )}
          <span className="chat-header-info">
            <strong>{name}</strong>
            <small className={typingNames.length ? 'typing-text' : ''}>{statusLine}</small>
          </span>
        </button>

        <div className="chat-header-actions">
          <button
            type="button"
            className={`icon-btn ${rightPanelOpen ? 'active' : ''}`}
            onClick={() => setRightPanelOpen(!rightPanelOpen)}
            title="Conversation info"
            aria-label="Toggle info panel"
          >
            <PanelRight size={18} />
          </button>
          {!isGlobalChat && (
            <div className="dropdown-wrap">
            <button
              type="button"
              className="icon-btn"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="Conversation menu"
              aria-expanded={menuOpen}
            >
              <MoreVertical size={18} />
            </button>
            {menuOpen && (
              <>
                <div className="dropdown-backdrop" onClick={() => setMenuOpen(false)} />
                <div className="dropdown-menu">
                  {isGroup ? (
                    <>
                      <button
                        type="button"
                        className="dropdown-item"
                        onClick={() => {
                          setMenuOpen(false);
                          setShowGroupSettings(true);
                        }}
                      >
                        <Settings2 size={15} /> Group settings
                      </button>
                      <button
                        type="button"
                        className="dropdown-item danger"
                        onClick={() => {
                          setMenuOpen(false);
                          setConfirm('leave');
                        }}
                      >
                        <LogOut size={15} /> Leave group
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      className="dropdown-item"
                      onClick={() => {
                        setMenuOpen(false);
                        setShowProfile(true);
                      }}
                    >
                      <UserRound size={15} /> View profile
                    </button>
                  )}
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
                    <Trash2 size={15} /> {isGroup ? 'Delete group' : 'Delete conversation'}
                  </button>
                </div>
              </>
            )}
          </div>
          )}
        </div>
      </header>

      <MessageList />
      <TypingIndicator />
      <MessageInput />

      {!isGroup && partner && (
        <ProfileModal open={showProfile} onClose={() => setShowProfile(false)} user={partner} />
      )}
      {isGroup && (
        <GroupSettingsModal open={showGroupSettings} onClose={() => setShowGroupSettings(false)} conversation={conv} />
      )}

      <ConfirmDialog
        open={confirm === 'clear'}
        onClose={() => setConfirm(null)}
        onConfirm={async () => {
          await clearChatHistory(conv._id);
          setConfirm(null);
        }}
        title="Clear chat history?"
        message="Every message in this conversation will be removed for all members. This cannot be undone."
        confirmText="Clear history"
      />
      <ConfirmDialog
        open={confirm === 'delete'}
        onClose={() => setConfirm(null)}
        onConfirm={async () => {
          await deleteConversation(conv._id);
          setConfirm(null);
        }}
        title={isGroup ? 'Delete this group?' : 'Delete this conversation?'}
        message={
          isGroup
            ? 'The group and its entire message history will be permanently deleted for all members.'
            : 'The conversation and its entire message history will be permanently deleted for both participants.'
        }
        confirmText="Delete"
      />
      <ConfirmDialog
        open={confirm === 'leave'}
        onClose={() => setConfirm(null)}
        onConfirm={async () => {
          setConfirm(null);
          await leaveGroup(conv._id);
        }}
        title="Leave this group?"
        message="You will no longer receive messages from this group."
        confirmText="Leave group"
      />
    </section>
  );
}

function formatStatus(seen) {
  if (!seen) return 'last seen recently';
  const d = new Date(seen);
  const diff = Date.now() - d.getTime();
  if (diff < 60000) return 'last seen just now';
  if (diff < 3600000) return `last seen ${Math.floor(diff / 60000)} min ago`;
  if (d.toDateString() === new Date().toDateString())
    return `last seen today at ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
  if (diff < 172800000) return `last seen yesterday`;
  return `last seen ${d.toLocaleDateString([], { day: 'numeric', month: 'short' })}`;
}
