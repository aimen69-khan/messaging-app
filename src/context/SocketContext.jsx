import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { getToken } from '../api/client';
import { useAuth } from './AuthContext';

// Same-origin by default ("/" → window.location). When the API is hosted on
// another domain (e.g. Vercel frontend + Render backend), set VITE_SOCKET_URL.
const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || '/';

const SocketContext = createContext(null);

/**
 * Owns the Socket.IO connection. The socket is (re)created whenever the
 * auth token changes (login / logout). Socket.IO's built-in reconnection
 * handles network drops; `connected` powers the UI connection banner.
 */
export function SocketProvider({ children }) {
  const { token } = useAuth();
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);
  const hadConnection = useRef(false);

  useEffect(() => {
    if (!token) {
      setSocket(null);
      setConnected(false);
      hadConnection.current = false;
      return undefined;
    }

    const isVercelBackend = SOCKET_URL.includes('vercel.app');
    if (isVercelBackend) {
      // Vercel serverless functions cannot hold long-lived WebSocket connections.
      // This config only reduces the visible thrashing; the real fix is moving
      // the Socket.IO server to a persistent host (Render, Railway, Fly.io, VPS).
      // eslint-disable-next-line no-console
      console.warn(
        '[PulseChat] Socket.IO is pointing to a Vercel backend. WebSockets will not work reliably here. See FIXES.md.'
      );
    }

    const s = io(SOCKET_URL, {
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnection: true,
      // On Vercel the connection is dropped by the platform, so reconnecting
      // every 2-10 s with a cap limits noise without hiding the real problem.
      reconnectionAttempts: isVercelBackend ? 10 : Infinity,
      reconnectionDelay: isVercelBackend ? 2000 : 800,
      reconnectionDelayMax: isVercelBackend ? 10000 : 5000,
      randomizationFactor: 0.5,
    });
    setSocket(s);

    s.on('connect', () => setConnected(true));
    s.on('disconnect', () => setConnected(false));
    s.on('connect_error', () => setConnected(false));

    return () => {
      s.removeAllListeners();
      s.disconnect();
      setConnected(false);
      hadConnection.current = false;
    };
  }, [token]);

  // Expose whether we reconnected after a drop (consumers refetch missed data)
  useEffect(() => {
    if (connected) hadConnection.current = true;
  }, [connected]);

  return (
    <SocketContext.Provider value={{ socket, connected, hadConnection }}>
      {children}
    </SocketContext.Provider>
  );
}

export const useSocket = () => useContext(SocketContext);
