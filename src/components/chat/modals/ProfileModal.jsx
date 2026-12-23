import { useEffect } from 'react';
import { AtSign, CalendarDays, Info } from 'lucide-react';
import Modal from '../../common/Modal';
import Avatar from '../../common/Avatar';
import { useChat } from '../../../context/ChatContext';
import { formatLastSeen, formatMemberSince } from '../../../utils/format';

/** Read-only user profile card (chat partner / group member). */
export default function ProfileModal({ open, onClose, user }) {
  const { onlineUsers } = useChat();

  useEffect(() => {
    if (open && user) document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
    };
  }, [open, user]);

  if (!user) return null;

  const isOnline = onlineUsers.has(String(user._id)) || user.isOnline;

  return (
    <Modal open={open} onClose={onClose} title="Profile">
      <div className="profile-card">
        <Avatar
          src={user.avatar}
          name={user.fullName}
          id={user._id}
          size={92}
          online={isOnline}
        />
        <strong className="profile-name">{user.fullName}</strong>
        <span className="profile-username">@{user.username}</span>

        <span className={`presence-pill ${isOnline ? 'online' : 'offline'}`}>
          {isOnline ? 'online now' : formatLastSeen(user.lastSeen)}
        </span>

        {user.bio ? (
          <div className="profile-bio">
            <Info size={14} />
            <p>{user.bio}</p>
          </div>
        ) : null}

        <ul className="detail-list">
          <li>
            <AtSign size={14} /> @{user.username}
          </li>
          <li>
            <CalendarDays size={14} /> Member since {formatMemberSince(user.createdAt)}
          </li>
        </ul>
      </div>
    </Modal>
  );
}
