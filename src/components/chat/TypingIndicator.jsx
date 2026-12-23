import { useChat } from '../../context/ChatContext';

/**
 * Animated "typing…" bubble shown under the message list while other
 * participants are typing in the active conversation.
 */
export default function TypingIndicator() {
  const { activeConversation, typingUsers } = useChat();
  if (!activeConversation || Object.keys(typingUsers).length === 0) return null;

  const names = Object.values(typingUsers).map((u) => u.fullName?.split(' ')[0] || 'Someone');
  const label =
    names.length === 1 ? `${names[0]} is typing…` : `${names.slice(0, 2).join(', ')}${names.length > 2 ? '…' : ''} are typing…`;

  return (
    <div className="typing-indicator" aria-live="polite">
      <span className="typing-bubble">
        <span className="typing-dot" />
        <span className="typing-dot" />
        <span className="typing-dot" />
      </span>
      <small className="typing-label">{label}</small>
    </div>
  );
}
