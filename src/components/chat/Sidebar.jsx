import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  MessageSquarePlus,
  Users,
  Moon,
  Sun,
  MoreVertical,
  Settings,
  LogOut,
  Search,
  X,
  MessageCircle,
} from 'lucide-react';
import toast from 'react-hot-toast';

import { useAuth } from '../../context/AuthContext';
import { useChat } from '../../context/ChatContext';
import { useTheme } from '../../context/ThemeContext';
import useDebounce from '../../hooks/useDebounce';
import api from '../../api/client';

import Avatar from '../common/Avatar';
import { ConversationSkeletonList } from '../common/Skeletons';
import EmptyState from '../common/EmptyState';
import ConversationItem from './ConversationItem';
import NewChatModal from './modals/NewChatModal';
import NewGroupModal from './modals/NewGroupModal';

/**
 * Left sidebar: profile, combined search (chats + people), recent
 * conversations with online status and unread counters.
 */
export default function Sidebar() {
  const { user, logout } = useAuth();
  const {
    conversations,
    loadingConversations,
    activeId,
    openConversation,
    getPartner,
    globalConversation,
    onlineUsers,
    createDirectConversation,
  } = useChat();
  const { theme, toggleTheme } = useTheme();

  const [query, setQuery] = useState('');
  const debouncedQuery = useDebounce(query, 250);
  const [userResults, setUserResults] = useState([]);
  const [searchingUsers, setSearchingUsers] = useState(false);
  const [showNewChat, setShowNewChat] = useState(false);
  const [showNewGroup, setShowNewGroup] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const q = query.trim().toLowerCase();
  const showPeople = q.length >= 2;

  // Server-side user search (debounced) for the combined search box
  useEffect(() => {
    if (debouncedQuery.trim().length < 2) {
      setUserResults([]);
      return undefined;
    }
    let cancelled = false;
    setSearchingUsers(true);
    api
      .get('/users/search', { params: { q: debouncedQuery.trim() } })
      .then(({ data }) => !cancelled && setUserResults(data.users))
      .catch(() => !cancelled && setUserResults([]))
      .finally(() => !cancelled && setSearchingUsers(false));
    return () => {
      cancelled = true;
    };
  }, [debouncedQuery]);

  // The Global Chat is pinned separately, so keep it out of the recent list
  const regularConversations = useMemo(
    () => (globalConversation ? conversations.filter((c) => !c.isGlobal) : conversations),
    [conversations, globalConversation]
  );

  const filteredConversations = useMemo(() => {
    if (!q) return regularConversations;
    return regularConversations.filter((c) => {
      const partner = getPartner(c);
      const name =
        c.type === 'group'
          ? c.name || ''
          : partner?.fullName?.toLowerCase() || partner?.username?.toLowerCase() || '';
      const preview = c.lastMessage?.preview?.toLowerCase() || '';
      return name.includes(q) || preview.includes(q);
    });
  }, [regularConversations, q, getPartner]);

  const handleLogout = async () => {
    setMenuOpen(false);
    await logout();
    toast.success('Logged out. See you soon!');
  };

  return (
    <aside className="sidebar">
      <header className="sidebar-header">
        <Link to="/settings" className="sidebar-profile" aria-label="Open settings">
          <Avatar src={user?.avatar} name={user?.fullName} id={user?._id} size={42} />
          <span className="sidebar-profile-info">
            <strong>{user?.fullName}</strong>
            <small>@{user?.username}</small>
          </span>
        </Link>
        <div className="sidebar-header-actions">
          <button
            type="button"
            className="icon-btn"
            onClick={toggleTheme}
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-label="Toggle theme"
          >
            {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setShowNewChat(true)}
            title="New conversation"
            aria-label="New conversation"
          >
            <MessageSquarePlus size={17} />
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setShowNewGroup(true)}
            title="New group"
            aria-label="New group"
          >
            <Users size={17} />
          </button>
          <div className="dropdown-wrap">
            <button
              type="button"
              className="icon-btn"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="More options"
              aria-expanded={menuOpen}
            >
              <MoreVertical size={17} />
            </button>
            {menuOpen && (
              <>
                <div className="dropdown-backdrop" onClick={() => setMenuOpen(false)} />
                <div className="dropdown-menu">
                  <Link to="/settings" className="dropdown-item" onClick={() => setMenuOpen(false)}>
                    <Settings size={15} /> Settings
                  </Link>
                  <button type="button" className="dropdown-item danger" onClick={handleLogout}>
                    <LogOut size={15} /> Log out
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      <div className="sidebar-search">
        <div className="input-wrap">
          <Search size={16} className="input-icon" />
          <input
            type="text"
            placeholder="Search chats & people…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search conversations and users"
          />
          {query && (
            <button type="button" className="eye-btn" onClick={() => setQuery('')} aria-label="Clear search">
              <X size={15} />
            </button>
          )}
        </div>
      </div>

      <div className="conversation-scroll">
        {loadingConversations ? (
          <ConversationSkeletonList />
        ) : !conversations.length && !showPeople ? (
          <EmptyState
            icon={<MessageCircle size={30} />}
            title="No conversations yet"
            description="Start a new chat or create a group to get going."
          />
        ) : (
          <>
            {globalConversation && (
              <>
                <div className="conversation-section-label">Pinned</div>
                <div className="conversation-list">
                  <ConversationItem
                    conversation={globalConversation}
                    active={globalConversation._id === activeId}
                    onClick={() => openConversation(globalConversation._id)}
                    myId={user?._id}
                  />
                </div>
              </>
            )}
            {filteredConversations.length > 0 && (
              <div className="conversation-section-label">
                {q ? `Chats (${filteredConversations.length})` : 'Recent'}
              </div>
            )}
            <div className="conversation-list">
              {filteredConversations.map((c) => (
                <ConversationItem
                  key={c._id}
                  conversation={c}
                  active={c._id === activeId}
                  onClick={() => openConversation(c._id)}
                  partner={getPartner(c)}
                  online={c.type === 'direct' && onlineUsers.has(String(getPartner(c)?._id || ''))}
                  myId={user?._id}
                />
              ))}
              {q && filteredConversations.length === 0 && (
                <p className="conversation-none">No chats match “{query}”.</p>
              )}
            </div>

            {showPeople && (
              <>
                <div className="conversation-section-label">
                  People {searchingUsers ? '· searching…' : `(${userResults.length})`}
                </div>
                <div className="conversation-list">
                  {userResults.map((u) => (
                    <ConversationItem
                      key={`user-${u._id}`}
                      user={u}
                      isUserResult
                      onClick={() => createDirectConversation(u._id)}
                    />
                  ))}
                  {!searchingUsers && userResults.length === 0 && (
                    <p className="conversation-none">No people match “{query}”.</p>
                  )}
                </div>
              </>
            )}
          </>
        )}
      </div>

      <NewChatModal open={showNewChat} onClose={() => setShowNewChat(false)} />
      <NewGroupModal open={showNewGroup} onClose={() => setShowNewGroup(false)} />
    </aside>
  );
}
