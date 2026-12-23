import { useEffect, useState } from 'react';
import { Search, Loader2, MessageSquarePlus } from 'lucide-react';
import Modal from '../../common/Modal';
import Avatar from '../../common/Avatar';
import useDebounce from '../../../hooks/useDebounce';
import api from '../../../api/client';
import { useChat } from '../../../context/ChatContext';
import { ConversationSkeletonList } from '../../common/Skeletons';

/**
 * Start a new direct conversation — search registered users,
 * click to create/open the 1:1 chat.
 */
export default function NewChatModal({ open, onClose }) {
  const { createDirectConversation } = useChat();
  const [query, setQuery] = useState('');
  const debounced = useDebounce(query, 250);
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [picked, setPicked] = useState(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setResults([]);
      setPicked(null);
    }
  }, [open]);

  useEffect(() => {
    if (debounced.trim().length < 2) {
      setResults([]);
      return undefined;
    }
    let cancelled = false;
    setSearching(true);
    api
      .get('/users/search', { params: { q: debounced.trim() } })
      .then(({ data }) => !cancelled && setResults(data.users))
      .catch(() => !cancelled && setResults([]))
      .finally(() => !cancelled && setSearching(false));
    return () => {
      cancelled = true;
    };
  }, [debounced]);

  const startChat = async (userId) => {
    setPicked(userId);
    const conversation = await createDirectConversation(userId);
    if (conversation) onClose();
    else setPicked(null);
  };

  return (
    <Modal open={open} onClose={onClose} title="New conversation">
      <div className="input-wrap">
        <Search size={15} className="input-icon" />
        <input
          type="text"
          placeholder="Search people by name, username or email…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          autoFocus
        />
      </div>

      <div className="user-pick-list">
        {searching ? (
          <div className="user-pick-loading">
            <Loader2 size={16} className="spin" />
          </div>
        ) : results.length === 0 ? (
          <p className="panel-empty">
            {query.trim().length >= 2 ? 'No users found' : 'Type at least 2 characters to search'}
          </p>
        ) : (
          results.map((u) => (
            <button
              key={u._id}
              type="button"
              className="user-pick-row"
              onClick={() => startChat(u._id)}
              disabled={Boolean(picked)}
            >
              <Avatar src={u.avatar} name={u.fullName} id={u._id} size={40} online={Boolean(u.isOnline)} />
              <span className="member-info">
                <strong>{u.fullName}</strong>
                <small>@{u.username}</small>
              </span>
              {picked === u._id ? <Loader2 size={15} className="spin" /> : <MessageSquarePlus size={16} />}
            </button>
          ))
        )}
      </div>
    </Modal>
  );
}
