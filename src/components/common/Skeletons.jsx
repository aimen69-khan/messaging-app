/** Loading skeletons + app splash. */

export function SkeletonLine({ width = '100%', height = 12, rounded = 8 }) {
  return <span className="skeleton" style={{ width, height, borderRadius: rounded }} />;
}

export function LogoSplash() {
  return (
    <div className="logo-splash">
      <div className="logo-splash-mark">
        <svg viewBox="0 0 64 64" width="72" height="72" aria-hidden="true">
          <defs>
            <linearGradient id="splash-g" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#6366f1" />
              <stop offset="1" stopColor="#a855f7" />
            </linearGradient>
          </defs>
          <rect width="64" height="64" rx="16" fill="url(#splash-g)" />
          <path
            d="M18 22c0-2.2 1.8-4 4-4h20c2.2 0 4 1.8 4 4v14c0 2.2-1.8 4-4 4H30l-8 7v-7h-2c-2.2 0-4-1.8-4-4V22z"
            fill="#fff"
          />
        </svg>
      </div>
      <p>PulseChat</p>
    </div>
  );
}

/** Sidebar conversation list skeleton. */
export function ConversationSkeletonList({ count = 8 }) {
  return (
    <div className="conversation-list" aria-hidden="true">
      {Array.from({ length: count }).map((_, i) => (
        <div className="conversation-item skeleton-item" key={i}>
          <SkeletonLine width={48} height={48} rounded="50%" />
          <div className="skeleton-item-lines">
            <SkeletonLine width="55%" height={12} />
            <SkeletonLine width="80%" height={10} />
          </div>
        </div>
      ))}
    </div>
  );
}

/** Chat message skeleton (alternating sides). */
export function MessageSkeletonGroup({ count = 6 }) {
  return (
    <div className="message-skeleton-group" aria-hidden="true">
      {Array.from({ length: count }).map((_, i) => {
        const mine = i % 3 === 2;
        const width = 34 + ((i * 13) % 30);
        return (
          <div className={`message-row ${mine ? 'mine' : ''}`} key={i}>
            {!mine && <SkeletonLine width={30} height={30} rounded="50%" />}
            <div className="bubble-skeleton" style={{ width: `${width}%` }}>
              <SkeletonLine width="90%" height={11} />
              <SkeletonLine width="60%" height={11} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
