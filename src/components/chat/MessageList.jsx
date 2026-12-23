import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ChevronDown, Loader2 } from 'lucide-react';
import { useChat } from '../../context/ChatContext';
import { useAuth } from '../../context/AuthContext';
import { MessageSkeletonGroup } from '../common/Skeletons';
import MessageBubble from './MessageBubble';
import { formatDayDivider, formatTime } from '../../utils/format';

const SAME_GROUP_WINDOW = 4 * 60 * 1000; // 4 minutes

/** True when two consecutive messages belong to the same visual group. */
function sameGroup(prev, current) {
  if (!prev) return false;
  if (String(prev.sender?._id || prev.sender) !== String(current.sender?._id || current.sender)) return false;
  if (prev.type === 'system' || current.type === 'system') return false;
  return new Date(current.createdAt) - new Date(prev.createdAt) < SAME_GROUP_WINDOW;
}

/**
 * Scrollable message history with:
 *  - infinite scroll (older pages load when scrolling up)
 *  - day dividers + message grouping
 *  - auto scroll to bottom for new messages (when already near the bottom)
 */
export default function MessageList() {
  const { activeConversation, messages, loadingMessages, loadingOlder, hasMore, loadOlderMessages, getPartner, onlineUsers } = useChat();
  const { user } = useAuth();

  const scrollRef = useRef(null);
  const nearBottomRef = useRef(true);
  const [showJump, setShowJump] = useState(false);
  // Reaction picker state is per-message: exactly one picker can be open at a
  // time (null = all closed). Reset when the conversation changes so a picker
  // never reappears on its own after switching chats, scrolling or refreshing.
  const [activeReactionMessageId, setActiveReactionMessageId] = useState(null);
  useEffect(() => {
    setActiveReactionMessageId(null);
  }, [activeConversation?._id]);
  const prevCountRef = useRef(0);
  const prevHeightRef = useRef(0);

  const isGroup = activeConversation?.type === 'group' || Boolean(activeConversation?.isGlobal);

  // Track scroll position: infinite scroll + jump button visibility
  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    nearBottomRef.current = distanceFromBottom < 120;
    setShowJump(distanceFromBottom > 400);
    if (el.scrollTop < 80 && hasMore && !loadingOlder && !loadingMessages) {
      prevHeightRef.current = el.scrollHeight;
      loadOlderMessages();
    }
  };

  // Keep the viewport anchored when older messages are prepended
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el || !loadingOlder) return;
    if (prevHeightRef.current) {
      el.scrollTop += el.scrollHeight - prevHeightRef.current;
      prevHeightRef.current = 0;
    }
  }, [messages, loadingOlder]);

  // New message: follow the tail if we were already near the bottom (or sent it)
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const grew = messages.length > prevCountRef.current;
    const lastIsMine = messages.length && String(messages[messages.length - 1].sender?._id) === String(user?._id);
    if (grew && (nearBottomRef.current || lastIsMine)) {
      el.scrollTop = el.scrollHeight;
    }
    prevCountRef.current = messages.length;
  }, [messages, user?._id]);

  // Jump to the bottom when opening a conversation
  useEffect(() => {
    if (loadingMessages) return;
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
    prevCountRef.current = messages.length;
    nearBottomRef.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeConversation?._id, loadingMessages]);

  if (loadingMessages) {
    return (
      <div className="message-scroll">
        <MessageSkeletonGroup />
      </div>
    );
  }

  const partner = getPartner(activeConversation);
  const partnerId = String(partner?._id || '');

  return (
    <div className="message-scroll" ref={scrollRef} onScroll={handleScroll}>
      {loadingOlder && (
        <div className="older-loading">
          <Loader2 size={14} className="spin" /> Loading earlier messages…
        </div>
      )}
      {!hasMore && messages.length > 0 && (
        <div className="chat-start-notice">
          <span>This is the beginning of your conversation</span>
        </div>
      )}

      {messages.length === 0 ? (
        <div className="chat-empty-history">
          <p>
            No messages yet — say hi to{' '}
            {activeConversation?.isGlobal ? 'everyone' : isGroup ? 'the group' : partner?.fullName?.split(' ')[0] || 'them'} 👋
          </p>
        </div>
      ) : (
        messages.map((message, i) => {
          const prev = messages[i - 1];
          const grouped = sameGroup(prev, message);
          const newDay = !prev || new Date(prev.createdAt).toDateString() !== new Date(message.createdAt).toDateString();
          const mine = String(message.sender?._id || message.sender) === String(user?._id);

          return (
            <div key={message._id || message.localId}>
              {newDay && (
                <div className="day-divider">
                  <span>{formatDayDivider(message.createdAt)}</span>
                </div>
              )}
              <MessageBubble
                message={message}
                mine={mine}
                grouped={grouped}
                isGroupChat={isGroup}
                showSender={!mine && isGroup}
                conversation={activeConversation}
                myId={user?._id}
                partnerOnline={onlineUsers.has(partnerId) || partner?.isOnline}
                reactionPickerOpen={activeReactionMessageId === message._id}
                onToggleReactionPicker={() =>
                  setActiveReactionMessageId((current) =>
                    current === message._id ? null : message._id
                  )
                }
                onCloseReactionPicker={() => setActiveReactionMessageId(null)}
              />
            </div>
          );
        })
      )}

      {showJump && (
        <button
          type="button"
          className="jump-to-bottom"
          onClick={() => {
            const el = scrollRef.current;
            if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
          }}
          aria-label="Scroll to latest messages"
        >
          <ChevronDown size={17} />
        </button>
      )}
    </div>
  );
}
