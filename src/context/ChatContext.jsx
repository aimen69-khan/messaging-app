import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import api from '../api/client';
import { useAuth } from './AuthContext';
import { useSocket } from './SocketContext';
import { useSettings } from './SettingsContext';
import { playMessageSound } from '../utils/sound';

const ChatContext = createContext(null);

/** Snapshot preview text for the conversation list / notifications. */
const previewFor = (message) => {
  if (!message) return '';
  switch (message.type) {
    case 'image':
      return '📷 Photo';
    case 'file':
      return `📎 ${message.attachment?.name || 'File'}`;
    default:
      return message.content || '';
  }
};

/**
 * Slow-sync poll interval — how often conversations and the active chat are
 * re-fetched while the realtime server is unreachable (e.g. the API is
 * deployed on a serverless host that cannot hold WebSockets). Default 7 s;
 * override with VITE_POLL_MS (clamped to 3–60 s). Set to 0 to keep the default.
 */
const POLL_MS = (() => {
  const n = Number(import.meta.env.VITE_POLL_MS);
  if (!Number.isFinite(n) || n <= 0) return 7000;
  return Math.min(Math.max(Math.round(n), 3000), 60000);
})();

export function ChatProvider({ children }) {
  const { user } = useAuth();
  const { socket, connected } = useSocket();
  const { settings } = useSettings();

  const [conversations, setConversations] = useState([]);
  const [loadingConversations, setLoadingConversations] = useState(true);
  const [activeId, setActiveId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [typingUsers, setTypingUsers] = useState({});
  const [onlineUsers, setOnlineUsers] = useState(() => new Set());
  const [lastSeenMap, setLastSeenMap] = useState({});
  const [replyTo, setReplyTo] = useState(null);
  const [editing, setEditing] = useState(null);
  const [rightPanelOpen, setRightPanelOpen] = useState(false);

  const myId = user?._id || null;

  // Refs keep socket handlers free of stale closures
  const activeIdRef = useRef(null);
  const myIdRef = useRef(myId);
  const usernameRef = useRef(user?.username);
  const conversationsRef = useRef(conversations);
  const settingsRef = useRef(settings);
  const pageRef = useRef(1);
  const typingTimersRef = useRef({});
  const prevConnectedRef = useRef(false);
  // Message ids already shown/toasted — shared by the socket handler and the
  // slow-sync poller so the same message never notifies twice.
  const seenIncomingIdsRef = useRef(new Set());

  useEffect(() => {
    myIdRef.current = myId;
    usernameRef.current = user?.username;
  }, [myId, user?.username]);
  useEffect(() => {
    conversationsRef.current = conversations;
  }, [conversations]);
  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  /* ------------------------------------------------ helpers ------------------------------------------------ */

  const getPartner = useCallback(
    (conversation) => {
      if (!conversation || conversation.type !== 'direct') return null;
      return (
        conversation.participants?.find((p) => String(p.user?._id || p.user) !== String(myIdRef.current))?.user ||
        conversation.participants?.[0]?.user ||
        null
      );
    },
    []
  );

  const getConversationName = useCallback(
    (conversation) => {
      if (!conversation) return '';
      if (conversation.type === 'global') return conversation.name || 'Global Chat';
      if (conversation.type === 'group') return conversation.name || 'Group';
      const partner = getPartner(conversation);
      return partner?.fullName || partner?.username || 'Direct chat';
    },
    [getPartner]
  );

  /** True when the logged-in user is an admin of the given conversation. */
  const isAdminOf = useCallback(
    (conversation) => {
      if (!conversation) return false;
      return (conversation.participants || []).some(
        (p) => String(p.user?._id || p.user) === String(myIdRef.current) && p.role === 'admin'
      );
    },
    []
  );

  const markRead = useCallback(
    (conversationId) => {
      if (activeIdRef.current !== conversationId) return;
      if (socket && connected) {
        socket.emit('conversation:read', { conversationId });
      } else {
        // No realtime connection (slow-sync mode): fall back to the REST
        // endpoint so unread badges and read receipts still stay correct.
        api.post(`/conversations/${conversationId}/read`).catch(() => {});
      }
      setConversations((prev) =>
        prev.map((c) => (c._id === conversationId ? { ...c, myUnread: 0 } : c))
      );
    },
    [socket, connected]
  );

  const fetchConversations = useCallback(async () => {
    try {
      const { data } = await api.get('/conversations');
      setConversations(data.conversations);
    } catch (err) {
      /* handled by the connection banner */
    } finally {
      setLoadingConversations(false);
    }
  }, []);

  /** Adds/updates one message in the active list without duplicates. */
  const upsertMessage = useCallback((message) => {
    setMessages((prev) => {
      if (message._id && prev.some((m) => m._id === message._id)) return prev;
      if (message.localId && prev.some((m) => m.localId === message.localId)) {
        return prev.map((m) => (m.localId === message.localId ? message : m));
      }
      return [...prev, message];
    });
  }, []);

  /** Replaces an optimistic local message with the server's response. */
  const replaceLocal = useCallback((localId, serverMessage) => {
    setMessages((prev) => {
      const alreadyPresent = serverMessage._id && prev.some((m) => m._id === serverMessage._id);
      if (alreadyPresent) return prev.filter((m) => m.localId !== localId);
      return prev.map((m) => (m.localId === localId ? serverMessage : m));
    });
  }, []);

  const upsertConversation = useCallback((conversation) => {
    setConversations((prev) => {
      const rest = prev.filter((c) => c._id !== conversation._id);
      const existing = prev.find((c) => c._id === conversation._id);
      const merged = { ...existing, ...conversation };
      return [merged, ...rest];
    });
  }, []);

  /* --------------------------------------------- notifications --------------------------------------------- */

  const notifyIncoming = useCallback((message, conversationId) => {
    const senderId = message.sender && String(message.sender._id);
    if (!senderId || senderId === String(myIdRef.current)) return;

    const conversation = conversationsRef.current.find((c) => c._id === conversationId);
    const senderName = message.sender?.fullName || 'Someone';
    const isGroup = conversation?.type === 'group' || conversation?.isGlobal;
    const chatName = conversation ? (isGroup ? conversation.name || 'Global Chat' : senderName) : 'New message';
    const mentioned =
      message.type === 'text' &&
      usernameRef.current &&
      new RegExp(`@${usernameRef.current}\\b`, 'i').test(message.content || '');

    if (settingsRef.current.toastNotifications) {
      const body = mentioned
        ? `${senderName} mentioned you in ${chatName}`
        : settingsRef.current.messagePreviewInToasts
          ? previewFor(message).slice(0, 80) || 'New message'
          : 'New message';
      toast(body, { icon: mentioned ? '💬' : '✉️', id: `msg-${message._id}` });
    }
    if (settingsRef.current.soundEnabled) playMessageSound();

    if (
      settingsRef.current.browserNotifications &&
      'Notification' in window &&
      Notification.permission === 'granted' &&
      (document.hidden || activeIdRef.current !== conversationId)
    ) {
      try {
        new Notification(mentioned ? `${senderName} mentioned you` : senderName, {
          body: isGroup && !mentioned ? `${chatName}: ${previewFor(message).slice(0, 60)}` : previewFor(message).slice(0, 80),
          tag: conversationId,
        });
      } catch (err) {
        /* notifications can throw in some browsers — ignore */
      }
    }
  }, []);

  /* ---------------------------------------------- socket events ---------------------------------------------- */

  useEffect(() => {
    if (!socket) return undefined;

    const onNewMessage = ({ conversationId, message }) => {
      if (!message || !conversationId) return;
      const isMine = message.sender && String(message.sender._id) === String(myIdRef.current);
      if (message._id) seenIncomingIdsRef.current.add(message._id); // slow-sync dedupe

      setConversations((prev) => {
        const existing = prev.find((c) => c._id === conversationId);
        if (!existing) {
          fetchConversations();
          return prev;
        }
        const unreadInc = !isMine && activeIdRef.current !== conversationId ? 1 : 0;
        const updated = {
          ...existing,
          lastMessage: {
            message: message._id,
            sender: message.sender?._id,
            preview: previewFor(message).slice(0, 90),
            type: message.type,
            createdAt: message.createdAt,
          },
          myUnread: (existing.myUnread || 0) + unreadInc,
        };
        return [updated, ...prev.filter((c) => c._id !== conversationId)];
      });

      if (activeIdRef.current === conversationId) {
        upsertMessage(message);
        if (document.visibilityState === 'visible') markRead(conversationId);
      } else if (!isMine) {
        notifyIncoming(message, conversationId);
      }
    };

    const onConversationNew = ({ conversation }) => {
      if (conversation) upsertConversation({ ...conversation, myUnread: conversation.myUnread || 0 });
    };

    const onConversationUpdated = ({ conversation }) => {
      if (!conversation) return;
      setConversations((prev) =>
        prev.map((c) => (c._id === conversation._id ? { ...c, ...conversation, myUnread: c.myUnread } : c))
      );
    };

    const onConversationDeleted = ({ conversationId }) => {
      setConversations((prev) => prev.filter((c) => c._id !== conversationId));
      if (activeIdRef.current === conversationId) {
        activeIdRef.current = null;
        setActiveId(null);
        setMessages([]);
        setReplyTo(null);
        setEditing(null);
        toast('This conversation is no longer available', { icon: '👋' });
      }
    };

    const onConversationCleared = ({ conversationId }) => {
      setConversations((prev) =>
        prev.map((c) => (c._id === conversationId ? { ...c, lastMessage: null } : c))
      );
      if (activeIdRef.current === conversationId) {
        setMessages([]);
        setHasMore(false);
        setReplyTo(null);
        setEditing(null);
      }
    };

    const onMessageUpdated = ({ message }) => {
      if (!message) return;
      setMessages((prev) => prev.map((m) => (m._id === message._id ? { ...m, ...message } : m)));
    };

    const onMessageDeleted = ({ message, scope }) => {
      if (!message) return;
      setMessages((prev) => {
        if (scope === 'me') {
          return message.hiddenFor?.some((id) => String(id) === String(myIdRef.current))
            ? prev.filter((m) => m._id !== message._id)
            : prev;
        }
        return prev.map((m) => (m._id === message._id ? { ...m, ...message } : m));
      });
    };

    const onTyping = ({ conversationId, user: typingUser, isTyping }) => {
      if (conversationId !== activeIdRef.current) return;
      if (!typingUser || String(typingUser._id) === String(myIdRef.current)) return;
      setTypingUsers((prev) => {
        const next = { ...prev };
        if (isTyping) next[typingUser._id] = typingUser;
        else delete next[typingUser._id];
        return next;
      });
      if (isTyping) {
        clearTimeout(typingTimersRef.current[typingUser._id]);
        typingTimersRef.current[typingUser._id] = setTimeout(() => {
          setTypingUsers((prev) => {
            const next = { ...prev };
            delete next[typingUser._id];
            return next;
          });
        }, 4000);
      }
    };

    const onRead = ({ conversationId, userId, lastReadAt }) => {
      if (String(userId) === String(myIdRef.current)) {
        setConversations((prev) => prev.map((c) => (c._id === conversationId ? { ...c, myUnread: 0 } : c)));
        return;
      }
      setConversations((prev) =>
        prev.map((c) => {
          if (c._id !== conversationId) return c;
          return {
            ...c,
            participants: (c.participants || []).map((p) =>
              String(p.user?._id || p.user) === String(userId) ? { ...p, lastReadAt } : p
            ),
          };
        })
      );
    };

    const onPresenceInit = ({ onlineUserIds }) => {
      setOnlineUsers(new Set(onlineUserIds || []));
    };

    const onPresenceUpdate = ({ userId, isOnline, lastSeen }) => {
      setOnlineUsers((prev) => {
        const next = new Set(prev);
        if (isOnline) next.add(userId);
        else next.delete(userId);
        return next;
      });
      if (lastSeen) setLastSeenMap((prev) => ({ ...prev, [userId]: lastSeen }));
    };

    const onUserUpdated = ({ user: updatedUser }) => {
      if (!updatedUser?._id) return;
      setConversations((prev) =>
        prev.map((c) => ({
          ...c,
          participants: (c.participants || []).map((p) =>
            String(p.user?._id || p.user) === String(updatedUser._id) ? { ...p, user: updatedUser } : p
          ),
        }))
      );
    };

    socket.on('message:new', onNewMessage);
    socket.on('conversation:new', onConversationNew);
    socket.on('conversation:updated', onConversationUpdated);
    socket.on('conversation:deleted', onConversationDeleted);
    socket.on('conversation:cleared', onConversationCleared);
    socket.on('message:updated', onMessageUpdated);
    socket.on('message:deleted', onMessageDeleted);
    socket.on('typing', onTyping);
    socket.on('conversation:read', onRead);
    socket.on('presence:init', onPresenceInit);
    socket.on('presence:update', onPresenceUpdate);
    socket.on('user:updated', onUserUpdated);

    return () => {
      socket.off('message:new', onNewMessage);
      socket.off('conversation:new', onConversationNew);
      socket.off('conversation:updated', onConversationUpdated);
      socket.off('conversation:deleted', onConversationDeleted);
      socket.off('conversation:cleared', onConversationCleared);
      socket.off('message:updated', onMessageUpdated);
      socket.off('message:deleted', onMessageDeleted);
      socket.off('typing', onTyping);
      socket.off('conversation:read', onRead);
      socket.off('presence:init', onPresenceInit);
      socket.off('presence:update', onPresenceUpdate);
      socket.off('user:updated', onUserUpdated);
    };
  }, [socket, fetchConversations, upsertMessage, markRead, notifyIncoming, upsertConversation]);

  /* ------------------------------------------- data effects ------------------------------------------- */

  // Load conversations on login; clear on logout
  useEffect(() => {
    if (user) {
      setLoadingConversations(true);
      fetchConversations();
    } else {
      setConversations([]);
      setActiveId(null);
      activeIdRef.current = null;
      setMessages([]);
      setOnlineUsers(new Set());
      setTypingUsers({});
      setLoadingConversations(false);
    }
  }, [user, fetchConversations]);

  // Mark active chat read when the tab becomes visible again
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible' && activeIdRef.current) {
        markRead(activeIdRef.current);
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [markRead]);

  // Reconnected after a drop: catch up on anything missed
  useEffect(() => {
    if (connected && prevConnectedRef.current) {
      fetchConversations();
      const id = activeIdRef.current;
      if (id) {
        api
          .get(`/messages/${id}?page=1&limit=25`)
          .then(({ data }) => {
            if (activeIdRef.current !== id) return;
            setMessages((prev) => {
              const byId = new Map(prev.map((m) => [m._id || m.localId, m]));
              data.messages.forEach((m) => byId.set(m._id, m));
              const merged = [...byId.values()].filter((m) => m._id || !m.failed);
              return merged.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
            });
            markRead(id);
          })
          .catch(() => {});
      }
    }
    prevConnectedRef.current = connected;
  }, [connected, fetchConversations, markRead]);

  // Unread badge in the browser tab title
  useEffect(() => {
    const total = conversations.reduce((sum, c) => sum + (c.myUnread || 0), 0);
    document.title = total > 0 ? `(${total}) PulseChat` : 'PulseChat — Real-time Messaging';
  }, [conversations]);

  /* --------------------------- slow-sync polling fallback --------------------------- */
  // When the Socket.IO server is unreachable — the API is deployed on a
  // host that cannot hold WebSockets (Vercel serverless) or the realtime
  // connection dropped — the app degrades gracefully instead of stalling:
  // conversations and the open chat are re-fetched on a timer, so incoming
  // messages still appear within a few seconds and unread badges stay
  // fresh. The moment the socket connects again, polling stops by itself.
  useEffect(() => {
    if (!user || connected) return undefined;

    let cancelled = false;
    const tick = async () => {
      try {
        await fetchConversations();

        const id = activeIdRef.current;
        if (!id) return;
        const { data } = await api.get(`/messages/${id}?page=1&limit=25`);
        if (cancelled || activeIdRef.current !== id) return;

        // Toast / sound / browser notification for messages that arrived
        // between polls (from others, once). History is pre-seeded by
        // openConversation, so it never re-notifies for old messages.
        let hasNewIncoming = false;
        data.messages.forEach((m) => {
          if (!m._id || seenIncomingIdsRef.current.has(m._id)) return;
          seenIncomingIdsRef.current.add(m._id);
          const senderId = m.sender && String(m.sender._id);
          if (senderId && senderId !== String(myIdRef.current)) {
            hasNewIncoming = true;
            notifyIncoming(m, id);
          }
        });

        // Merge the fresh page into the open chat (same strategy as the
        // reconnect catch-up: keep local pending/failed messages, dedupe by _id).
        setMessages((prev) => {
          const byId = new Map(prev.map((m) => [m._id || m.localId, m]));
          data.messages.forEach((m) => byId.set(m._id, m));
          const merged = [...byId.values()].filter((m) => m._id || !m.failed);
          return merged.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
        });

        const conv = conversationsRef.current.find((c) => c._id === id);
        if (document.visibilityState === 'visible' && (hasNewIncoming || (conv?.myUnread || 0) > 0)) {
          markRead(id);
        }
      } catch (_err) {
        /* transient — the next tick retries */
      }
    };

    const interval = setInterval(tick, POLL_MS);
    const first = setTimeout(tick, 1500); // quick catch-up right after the socket fails
    return () => {
      cancelled = true;
      clearInterval(interval);
      clearTimeout(first);
    };
  }, [user, connected, fetchConversations, markRead, notifyIncoming]);

  /* ---------------------------------------------- actions ---------------------------------------------- */

  const openConversation = useCallback(
    async (id) => {
      setActiveId(id);
      activeIdRef.current = id;
      setReplyTo(null);
      setEditing(null);
      setTypingUsers({});
      setMessages([]);
      setLoadingMessages(true);
      setHasMore(false);
      pageRef.current = 1;

      socket?.emit('conversation:join', { conversationId: id });

      try {
        const { data } = await api.get(`/messages/${id}?page=1&limit=25`);
        if (activeIdRef.current !== id) return;
        setMessages(data.messages);
        setHasMore(data.hasMore);
        // Slow-sync bookkeeping: history loaded on open must never trigger
        // "new message" notifications when the polling fallback re-reads it.
        data.messages.forEach((m) => {
          if (m._id) seenIncomingIdsRef.current.add(m._id);
        });
      } catch (err) {
        toast.error(err?.response?.data?.message || 'Could not load messages.');
      } finally {
        if (activeIdRef.current === id) setLoadingMessages(false);
      }

      markRead(id);
      setConversations((prev) => prev.map((c) => (c._id === id ? { ...c, myUnread: 0 } : c)));
    },
    [socket, markRead]
  );

  const closeConversation = useCallback(() => {
    if (activeIdRef.current && socket) {
      socket.emit('conversation:leave', { conversationId: activeIdRef.current });
    }
    activeIdRef.current = null;
    setActiveId(null);
    setMessages([]);
    setRightPanelOpen(false);
    setReplyTo(null);
    setEditing(null);
    setTypingUsers({});
  }, [socket]);

  const loadOlderMessages = useCallback(async () => {
    const id = activeIdRef.current;
    if (!id || loadingOlder || !hasMore) return;
    setLoadingOlder(true);
    const nextPage = pageRef.current + 1;
    try {
      const { data } = await api.get(`/messages/${id}?page=${nextPage}&limit=25`);
      if (activeIdRef.current !== id) return;
      setMessages((prev) => {
        const existingIds = new Set(prev.map((m) => m._id).filter(Boolean));
        const older = data.messages.filter((m) => !existingIds.has(m._id));
        return [...older, ...prev];
      });
      pageRef.current = nextPage;
      setHasMore(data.hasMore);
    } catch (err) {
      /* ignore pagination errors */
    } finally {
      setLoadingOlder(false);
    }
  }, [loadingOlder, hasMore]);

  const sendMessage = useCallback(
    async ({ content = '', file = null, replyToId = null, replyToMessage = null }) => {
      const conversationId = activeIdRef.current;
      if (!conversationId) return;

      const localId = `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const optimistic = {
        _id: null,
        localId,
        pending: true,
        failed: false,
        conversation: conversationId,
        sender: {
          _id: myIdRef.current,
          fullName: user?.fullName,
          username: user?.username,
          avatar: user?.avatar,
        },
        type: file ? (file.type && file.type.startsWith('image/') ? 'image' : 'file') : 'text',
        content,
        attachment: file
          ? {
              url: URL.createObjectURL(file),
              name: file.name,
              size: file.size,
              mimeType: file.type,
            }
          : null,
        replyTo: replyToMessage || null,
        reactions: [],
        pinned: false,
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, optimistic]);
      setReplyTo(null);

      const formData = new FormData();
      formData.append('content', content);
      if (replyToId) formData.append('replyTo', replyToId);
      if (file) formData.append('attachment', file);

      try {
        const { data } = await api.post(`/messages/${conversationId}`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        if (activeIdRef.current === conversationId) {
          replaceLocal(localId, data.message);
        }
      } catch (err) {
        setMessages((prev) =>
          prev.map((m) => (m.localId === localId ? { ...m, pending: false, failed: true } : m))
        );
        toast.error(err?.response?.data?.message || 'Message failed to send.');
      }
    },
    [user, replaceLocal]
  );

  const retryMessage = useCallback(
    async (message) => {
      const conversationId = activeIdRef.current;
      if (!conversationId || !message.localId) return;
      setMessages((prev) => prev.map((m) => (m.localId === message.localId ? { ...m, failed: false, pending: true } : m)));
      // Re-read the original file from the (failed) optimistic attachment is not possible —
      // failed messages store no File object, so rebuild what we can (text only).
      const formData = new FormData();
      formData.append('content', message.content || '');
      if (message.replyTo?._id) formData.append('replyTo', message.replyTo._id);
      try {
        const { data } = await api.post(`/messages/${conversationId}`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        replaceLocal(message.localId, data.message);
      } catch (err) {
        setMessages((prev) => prev.map((m) => (m.localId === message.localId ? { ...m, failed: true, pending: false } : m)));
        toast.error('Retry failed. Please try again.');
      }
    },
    [replaceLocal]
  );

  const editMessage = useCallback(async (message, content) => {
    try {
      const { data } = await api.put(`/messages/${message._id}`, { content });
      setMessages((prev) => prev.map((m) => (m._id === data.message._id ? { ...m, ...data.message } : m)));
      setEditing(null);
      toast.success('Message updated');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not edit the message.');
    }
  }, []);

  const deleteMessage = useCallback(async (message, scope = 'everyone') => {
    try {
      await api.delete(`/messages/${message._id}?scope=${scope}`);
      if (scope === 'me') {
        setMessages((prev) => prev.filter((m) => m._id !== message._id));
      }
      toast.success(scope === 'me' ? 'Message removed for you' : 'Message deleted');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not delete the message.');
    }
  }, []);

  const reactToMessage = useCallback(async (message, emoji) => {
    try {
      const { data } = await api.put(`/messages/${message._id}/react`, { emoji });
      setMessages((prev) => prev.map((m) => (m._id === data.message._id ? { ...m, ...data.message } : m)));
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not react.');
    }
  }, []);

  const pinMessage = useCallback(async (message) => {
    try {
      const { data } = await api.put(`/messages/${message._id}/pin`);
      setMessages((prev) => prev.map((m) => (m._id === data.message._id ? { ...m, ...data.message } : m)));
      toast.success(data.message.pinned ? 'Message pinned' : 'Message unpinned');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not pin the message.');
    }
  }, []);

  const forwardMessage = useCallback(async (message, conversationIds) => {
    try {
      await api.post(`/messages/${message._id}/forward`, { conversationIds });
      toast.success(`Forwarded to ${conversationIds.length} chat${conversationIds.length > 1 ? 's' : ''}`);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not forward the message.');
    }
  }, []);

  const emitTyping = useCallback(
    (isTyping) => {
      if (socket && activeIdRef.current) {
        socket.emit('typing', { conversationId: activeIdRef.current, isTyping });
      }
    },
    [socket]
  );

  const createDirectConversation = useCallback(
    async (userId) => {
      try {
        const { data } = await api.post('/conversations/direct', { userId });
        upsertConversation({ ...data.conversation, myUnread: data.conversation.myUnread || 0 });
        openConversation(data.conversation._id);
        return data.conversation;
      } catch (err) {
        toast.error(err?.response?.data?.message || 'Could not start the conversation.');
        return null;
      }
    },
    [openConversation, upsertConversation]
  );

  const createGroup = useCallback(
    async (formData) => {
      try {
        const { data } = await api.post('/groups', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        upsertConversation({ ...data.conversation, myUnread: 0 });
        openConversation(data.conversation._id);
        return data.conversation;
      } catch (err) {
        toast.error(err?.response?.data?.message || 'Could not create the group.');
        return null;
      }
    },
    [openConversation, upsertConversation]
  );

  const clearChatHistory = useCallback(async (conversationId) => {
    try {
      await api.post(`/conversations/${conversationId}/clear`);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not clear the chat.');
    }
  }, []);

  const deleteConversation = useCallback(async (conversationId) => {
    try {
      await api.delete(`/conversations/${conversationId}`);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not delete the conversation.');
    }
  }, []);

  const leaveGroup = useCallback(async (conversationId) => {
    try {
      await api.post(`/groups/${conversationId}/leave`);
      toast.success('You left the group.');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not leave the group.');
    }
  }, []);

  const value = useMemo(
    () => ({
      conversations,
      loadingConversations,
      activeId,
      activeConversation: conversations.find((c) => c._id === activeId) || null,
      globalConversation: conversations.find((c) => c.isGlobal) || null,
      messages,
      loadingMessages,
      hasMore,
      loadingOlder,
      typingUsers,
      onlineUsers,
      lastSeenMap,
      replyTo,
      editing,
      rightPanelOpen,
      getPartner,
      getConversationName,
      isAdminOf,
      setReplyTo,
      setEditing,
      setRightPanelOpen,
      openConversation,
      closeConversation,
      loadOlderMessages,
      sendMessage,
      retryMessage,
      editMessage,
      deleteMessage,
      reactToMessage,
      pinMessage,
      forwardMessage,
      emitTyping,
      createDirectConversation,
      createGroup,
      clearChatHistory,
      deleteConversation,
      leaveGroup,
    }),
    [
      conversations,
      loadingConversations,
      activeId,
      messages,
      loadingMessages,
      hasMore,
      loadingOlder,
      typingUsers,
      onlineUsers,
      lastSeenMap,
      replyTo,
      editing,
      rightPanelOpen,
      getPartner,
      getConversationName,
      isAdminOf,
      openConversation,
      closeConversation,
      loadOlderMessages,
      sendMessage,
      retryMessage,
      editMessage,
      deleteMessage,
      reactToMessage,
      pinMessage,
      forwardMessage,
      emitTyping,
      createDirectConversation,
      createGroup,
      clearChatHistory,
      deleteConversation,
      leaveGroup,
    ]
  );

  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
}

export const useChat = () => useContext(ChatContext);
