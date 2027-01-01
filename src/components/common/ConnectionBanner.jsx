import { useEffect, useState } from 'react';
import { RefreshCw, WifiOff } from 'lucide-react';
import { useSocket } from '../../context/SocketContext';
import { useAuth } from '../../context/AuthContext';

/**
 * Slim status banner, honest about the connection state:
 *
 *  - browser offline            → "You are offline — reconnecting…"
 *  - realtime dropped           → "Connection lost — reconnecting…"
 *    (the socket had connected before and is retrying)
 *  - realtime never established  → a CALM informational chip instead of a
 *    misleading "reconnecting" banner. This happens when the API host cannot
 *    hold WebSockets (e.g. a serverless deployment). The app has switched to
 *    slow-sync mode: conversations and the open chat are re-fetched every
 *    few seconds, so messages still arrive. Shown only after a 5 s grace
 *    period so a normal fast connect never flashes it.
 */
export default function ConnectionBanner() {
  const { user } = useAuth();
  const { connected } = useSocket();
  const [browserOffline, setBrowserOffline] = useState(!navigator.onLine);
  const [everConnected, setEverConnected] = useState(false);
  const [showSyncInfo, setShowSyncInfo] = useState(false);

  useEffect(() => {
    const onOffline = () => setBrowserOffline(true);
    const onOnline = () => setBrowserOffline(false);
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, []);

  // Track whether the socket ever connected (distinguishes a real drop
  // from "the server has no realtime support at all").
  useEffect(() => {
    if (connected) setEverConnected(true);
  }, [connected]);

  // Grace period: only reveal the slow-sync chip if the socket has been
  // failing for a while (never just during a normal initial connect).
  useEffect(() => {
    if (connected || everConnected) {
      setShowSyncInfo(false);
      return undefined;
    }
    const t = setTimeout(() => setShowSyncInfo(true), 5000);
    return () => clearTimeout(t);
  }, [connected, everConnected]);

  if (!user) return null;

  if (browserOffline) {
    return (
      <div className="connection-banner" role="status" aria-live="polite">
        <WifiOff size={14} />
        <span>You are offline — reconnecting…</span>
        <span className="connection-pulse" />
      </div>
    );
  }

  if (connected) return null;

  if (everConnected) {
    // A working realtime connection was lost — this one IS reconnecting.
    return (
      <div className="connection-banner" role="status" aria-live="polite">
        <WifiOff size={14} />
        <span>Connection lost — reconnecting…</span>
        <span className="connection-pulse" />
      </div>
    );
  }

  if (!showSyncInfo) return null;

  // Realtime unavailable on this host — the app is in slow-sync mode and
  // keeps working; nothing is "lost".
  return (
    <div
      className="connection-banner connection-banner--info"
      role="status"
      aria-live="polite"
      title="This server cannot keep a realtime connection open — PulseChat is refreshing your chats automatically every few seconds."
    >
      <RefreshCw size={14} className="connection-spin" />
      <span>Live sync on — messages refresh every few seconds</span>
    </div>
  );
}
