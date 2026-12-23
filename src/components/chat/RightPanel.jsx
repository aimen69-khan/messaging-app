import { useEffect, useRef, useState } from 'react';
import { X, Search, Pin, Image as ImageIcon, FileText, UserRound, Plus, Shield, CalendarDays, Loader2, Download, PinOff, Globe } from 'lucide-react';
import toast from 'react-hot-toast';

import { useChat } from '../../context/ChatContext';
import api, { fileUrl } from '../../api/client';
import Avatar from '../common/Avatar';
import { formatFileSize, formatTime, formatMemberSince } from '../../utils/format';
import { scrollToMessage } from '../../utils/scroll';
import useDebounce from '../../hooks/useDebounce';
import ImageViewer from './modals/ImageViewer';
import ProfileModal from './modals/ProfileModal';

const TABS = [
  { id: 'info', label: 'Info', icon: UserRound },
  { id: 'media', label: 'Media', icon: ImageIcon },
  { id: 'files', label: 'Files', icon: FileText },
  { id: 'pinned', label: 'Pinned', icon: Pin },
  { id: 'search', label: 'Search', icon: Search },
];

/**
 * Right sidebar (desktop column / slide-over drawer on smaller screens):
 * profile or group info, shared media & files, pinned messages and
 * in-conversation search.
 */
export default function RightPanel() {
  const {
    activeConversation,
    rightPanelOpen,
    setRightPanelOpen,
    getPartner,
    onlineUsers,
    isAdminOf,
  } = useChat();

  const [tab, setTab] = useState('info');
  const [media, setMedia] = useState([]);
  const [files, setFiles] = useState([]);
  const [pinned, setPinned] = useState([]);
  const [loadingPanel, setLoadingPanel] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearch = useDebounce(searchQuery, 300);
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [viewerSrc, setViewerSrc] = useState(null);
  const [profileUser, setProfileUser] = useState(null);
  const [addingMember, setAddingMember] = useState(false);
  const loadedFor = useRef(null);

  const conv = activeConversation;

  // Load tab data when the panel/conversation changes
  useEffect(() => {
    if (!rightPanelOpen || !conv) return;
    if (loadedFor.current === `${conv._id}:${tab}`) return;
    loadedFor.current = `${conv._id}:${tab}`;

    let cancelled = false;
    if (tab === 'media' || tab === 'files') {
      const which = tab;
      setLoadingPanel(true);
      api
        .get(`/messages/${conv._id}/media`, { params: { type: which === 'media' ? 'image' : 'file' } })
        .then(({ data }) => {
          if (cancelled) return;
          if (which === 'media') setMedia(data.items);
          else setFiles(data.items);
        })
        .catch(() => {})
        .finally(() => !cancelled && setLoadingPanel(false));
    } else if (tab === 'pinned') {
      setLoadingPanel(true);
      api
        .get(`/conversations/${conv._id}/pinned`)
        .then(({ data }) => !cancelled && setPinned(data.messages))
        .catch(() => {})
        .finally(() => !cancelled && setLoadingPanel(false));
    }
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rightPanelOpen, conv?._id, tab]);

  // In-conversation search
  useEffect(() => {
    if (tab !== 'search' || !conv || debouncedSearch.trim().length < 1) {
      setSearchResults([]);
      return undefined;
    }
    let cancelled = false;
    setSearching(true);
    api
      .get('/messages/search', { params: { q: debouncedSearch.trim(), conversationId: conv._id } })
      .then(({ data }) => !cancelled && setSearchResults(data.messages))
      .catch(() => !cancelled && setSearchResults([]))
      .finally(() => !cancelled && setSearching(false));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch, tab, conv?._id]);

  if (!rightPanelOpen || !conv) return null;

  const isGroup = conv.type === 'group';
  const isGlobalChat = Boolean(conv.isGlobal);
  const isGroupLike = isGroup || isGlobalChat;
  const partner = getPartner(conv);
  const name = isGlobalChat
    ? conv.name || 'Global Chat'
    : isGroup
      ? conv.name || 'Group'
      : partner?.fullName || 'Direct chat';

  return (
    <aside className="right-panel" aria-label="Conversation information">
      <header className="right-panel-head">
        <h3>Conversation info</h3>
        <button type="button" className="icon-btn" onClick={() => setRightPanelOpen(false)} aria-label="Close panel">
          <X size={18} />
        </button>
      </header>

      <nav className="right-panel-tabs">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            className={tab === id ? 'active' : ''}
            onClick={() => setTab(id)}
            aria-label={label}
            title={label}
          >
            <Icon size={15} />
            <span>{label}</span>
          </button>
        ))}
      </nav>

      <div className="right-panel-body">
        {tab === 'info' && (
          <div className="panel-info">
            <div className="panel-profile">
              {isGroupLike ? (
                <Avatar
                  src={isGlobalChat ? '' : conv.avatar}
                  name={name}
                  id={conv._id}
                  size={84}
                  icon={isGlobalChat ? <Globe /> : null}
                />
              ) : (
                <Avatar
                  src={partner?.avatar}
                  name={name}
                  id={partner?._id}
                  size={84}
                  online={onlineUsers.has(String(partner?._id)) || partner?.isOnline}
                />
              )}
              <strong>{name}</strong>
              {isGlobalChat ? (
                <small>Global chat · {conv.participants?.length.toLocaleString()} members</small>
              ) : isGroup ? (
                <small>Group · {conv.participants?.length} members</small>
              ) : (
                <small>@{partner?.username}</small>
              )}
            </div>

            {(isGroupLike ? conv.description : partner?.bio) ? (
              <div className="panel-section">
                <h4>{isGroupLike ? 'Description' : 'About'}</h4>
                <p>{isGroupLike ? conv.description : partner?.bio}</p>
              </div>
            ) : null}

            {!isGroup && partner && (
              <div className="panel-section">
                <h4>Details</h4>
                <ul className="detail-list">
                  <li>
                    <UserRound size={14} /> {partner.fullName}
                  </li>
                  <li>
                    <CalendarDays size={14} /> Member since {formatMemberSince(partner.createdAt)}
                  </li>
                  <li className="detail-actions">
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setProfileUser(partner)}>
                      View full profile
                    </button>
                  </li>
                </ul>
              </div>
            )}

            {isGroupLike && (
              <div className="panel-section">
                <div className="panel-section-head">
                  <h4>Members ({(conv.participants || []).length.toLocaleString()})</h4>
                  {isGroup && isAdminOf(conv) && (
                    <button type="button" className="icon-btn" onClick={() => setAddingMember(true)} aria-label="Add member">
                      <Plus size={15} />
                    </button>
                  )}
                </div>
                <ul className="member-list">
                  {(conv.participants || []).map((p) => (
                    <li key={p.user?._id}>
                      <button type="button" className="member-row" onClick={() => setProfileUser(p.user)}>
                        <Avatar
                          src={p.user?.avatar}
                          name={p.user?.fullName}
                          id={p.user?._id}
                          size={34}
                          online={onlineUsers.has(String(p.user?._id)) || p.user?.isOnline}
                        />
                        <span className="member-info">
                          <strong>{p.user?.fullName}</strong>
                          <small>@{p.user?.username}</small>
                        </span>
                        {p.role === 'admin' && (
                          <span className="admin-badge">
                            <Shield size={10} /> Admin
                          </span>
                        )}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {tab === 'media' && (
          <PanelGrid
            loading={loadingPanel}
            items={media}
            emptyText="No shared photos yet"
            onPick={(item) => setViewerSrc(item.attachment.url)}
          />
        )}

        {tab === 'files' && (
          <div className="panel-files">
            {loadingPanel ? (
              <PanelSpinner />
            ) : files.length === 0 ? (
              <p className="panel-empty">No shared files yet</p>
            ) : (
              files.map((f) => (
                <a key={f._id} className="file-row" href={fileUrl(f.attachment.url)} download={f.attachment.name} target="_blank" rel="noreferrer">
                  <FileText size={18} />
                  <span className="file-meta">
                    <strong>{f.attachment.name}</strong>
                    <small>
                      {formatFileSize(f.attachment.size)} · {formatTime(f.createdAt)}
                    </small>
                  </span>
                  <Download size={15} />
                </a>
              ))
            )}
          </div>
        )}

        {tab === 'pinned' && (
          <div className="panel-pinned">
            {loadingPanel ? (
              <PanelSpinner />
            ) : pinned.length === 0 ? (
              <p className="panel-empty">No pinned messages. Long-press a message and choose “Pin”.</p>
            ) : (
              pinned.map((m) => (
                <div key={m._id} className="pinned-row">
                  <button
                    type="button"
                    className="pinned-body"
                    onClick={() => {
                      if (!scrollToMessage(m._id)) toast('Load older messages to view it', { icon: '⬆️' });
                    }}
                  >
                    <strong>{m.sender?.fullName}</strong>
                    <span>
                      {m.type === 'image' ? '📷 Photo' : m.type === 'file' ? `📎 ${m.attachment?.name}` : m.content?.slice(0, 120)}
                    </span>
                    <small>{formatTime(m.createdAt)}</small>
                  </button>
                  <UnpinButton messageId={m._id} />
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'search' && (
          <div className="panel-search">
            <div className="input-wrap">
              <Search size={15} className="input-icon" />
              <input
                type="text"
                placeholder="Search in this conversation…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                autoFocus
              />
            </div>
            {searching ? (
              <PanelSpinner />
            ) : searchQuery.trim() && searchResults.length === 0 ? (
              <p className="panel-empty">No messages found</p>
            ) : (
              searchResults.map((m) => (
                <button
                  key={m._id}
                  type="button"
                  className="search-result-row"
                  onClick={() => {
                    if (!scrollToMessage(m._id)) toast('Load older messages to view it', { icon: '⬆️' });
                  }}
                >
                  <strong>{m.sender?.fullName}</strong>
                  <span>{m.content?.slice(0, 140)}</span>
                  <small>{formatTime(m.createdAt)}</small>
                </button>
              ))
            )}
          </div>
        )}
      </div>

      {viewerSrc && <ImageViewer src={fileUrl(viewerSrc)} onClose={() => setViewerSrc(null)} />}
      {profileUser && <ProfileModal open={Boolean(profileUser)} onClose={() => setProfileUser(null)} user={profileUser} />}
      {isGroup && isAdminOf(conv) && (
        <AddMemberModal open={addingMember} onClose={() => setAddingMember(false)} conversation={conv} />
      )}
    </aside>
  );
}

function UnpinButton({ messageId }) {
  const { pinMessage, messages } = useChat();
  const message = messages.find((m) => m._id === messageId);
  return (
    <button type="button" className="icon-btn" onClick={() => message && pinMessage(message)} aria-label="Unpin message">
      <PinOff size={14} />
    </button>
  );
}

function PanelGrid({ loading, items, emptyText, onPick }) {
  if (loading) return <PanelSpinner />;
  if (!items.length) return <p className="panel-empty">{emptyText}</p>;
  return (
    <div className="panel-media-grid">
      {items.map((item) => (
        <button key={item._id} type="button" className="media-thumb" onClick={() => onPick(item)} aria-label="View image">
          <img src={fileUrl(item.attachment.url)} alt={item.attachment.name || 'photo'} loading="lazy" />
        </button>
      ))}
    </div>
  );
}

function PanelSpinner() {
  return (
    <div className="panel-spinner">
      <Loader2 size={18} className="spin" />
    </div>
  );
}

/** Add members to a group (admin action from the info panel). */
function AddMemberModal({ open, onClose, conversation }) {
  const [query, setQuery] = useState('');
  const debounced = useDebounce(query, 250);
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (debounced.trim().length < 2) {
      setResults([]);
      return undefined;
    }
    let cancelled = false;
    setSearching(true);
    api
      .get('/users/search', { params: { q: debounced.trim() } })
      .then(({ data }) =>
        !cancelled &&
        setResults(data.users.filter((u) => !conversation.participants?.some((p) => String(p.user?._id) === String(u._id))))
      )
      .catch(() => !cancelled && setResults([]))
      .finally(() => !cancelled && setSearching(false));
    return () => {
      cancelled = true;
    };
  }, [debounced, conversation]);

  const addMember = async (userId) => {
    setBusy(true);
    try {
      await api.post(`/groups/${conversation._id}/members`, { userIds: [userId] });
      toast.success('Member added');
      onClose();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not add member.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Add member">
      <div className="input-wrap">
        <Search size={15} className="input-icon" />
        <input type="text" placeholder="Search users…" value={query} onChange={(e) => setQuery(e.target.value)} autoFocus />
      </div>
      <div className="user-pick-list">
        {searching ? (
          <PanelSpinner />
        ) : results.length === 0 ? (
          <p className="panel-empty">{query.trim().length >= 2 ? 'No users found' : 'Type at least 2 characters'}</p>
        ) : (
          results.map((u) => (
            <button key={u._id} type="button" className="user-pick-row" onClick={() => addMember(u._id)} disabled={busy}>
              <Avatar src={u.avatar} name={u.fullName} id={u._id} size={36} online={Boolean(u.isOnline)} />
              <span className="member-info">
                <strong>{u.fullName}</strong>
                <small>@{u.username}</small>
              </span>
              <Plus size={16} />
            </button>
          ))
        )}
      </div>
    </Modal>
  );
}
