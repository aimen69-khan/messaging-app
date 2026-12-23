import { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';
import { useSocket } from '../../context/SocketContext';
import { useAuth } from '../../context/AuthContext';

/**
 * Slim banner shown when the socket is disconnected or the browser goes
 * offline — the app is honest about connection state.
 */
export default function ConnectionBanner() {
  const { user } = useAuth();
  const { connected } = useSocket();
  const [browserOffline, setBrowserOffline] = useState(!navigator.onLine);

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

  if (!user) return null;
  const show = browserOffline || (!connected && !browserOffline);
  if (!show) return null;

  return (
    <div className="connection-banner" role="status" aria-live="polite">
      <WifiOff size={14} />
      <span>
        {browserOffline
          ? 'You are offline — reconnecting…'
          : 'Connection lost — reconnecting…'}
      </span>
      <span className="connection-pulse" />
    </div>
  );
}
