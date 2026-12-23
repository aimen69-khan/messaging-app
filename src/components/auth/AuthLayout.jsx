import { MessageCircle, Zap, Shield, Users } from 'lucide-react';

/**
 * Split layout for auth screens: brand panel on desktop, compact
 * header on mobile + form card.
 */
export default function AuthLayout({ children, title, subtitle }) {
  return (
    <div className="auth-page">
      <aside className="auth-brand" aria-hidden="true">
        <div className="auth-brand-blob auth-brand-blob-1" />
        <div className="auth-brand-blob auth-brand-blob-2" />
        <div className="auth-brand-content">
          <div className="auth-brand-logo">
            <MessageCircle size={30} strokeWidth={2.4} />
            <span>PulseChat</span>
          </div>
          <h1>
            Real-time messaging
            <br />
            <span className="grad-text">that keeps you connected.</span>
          </h1>
          <p className="auth-brand-sub">
            Chat privately or in groups, share files, react instantly — everything live, everything saved.
          </p>
          <ul className="auth-brand-features">
            <li>
              <span className="feature-chip">
                <Zap size={15} />
              </span>
              Instant delivery with typing indicators & read receipts
            </li>
            <li>
              <span className="feature-chip">
                <Users size={15} />
              </span>
              Group chats with admins, members & shared media
            </li>
            <li>
              <span className="feature-chip">
                <Shield size={15} />
              </span>
              Secure JWT auth, hashed passwords, rate-limited API
            </li>
          </ul>
          <div className="auth-brand-mock" aria-hidden="true">
            <div className="mock-bubble mock-in">
              <span>Hey! How's the project going? 👋</span>
              <time>09:41</time>
            </div>
            <div className="mock-bubble mock-out">
              <span>Almost done — shipping today 🚀</span>
              <time>09:42</time>
            </div>
            <div className="mock-bubble mock-in">
              <span>Amazing! Let's celebrate tonight 🎉</span>
              <time>09:42</time>
            </div>
          </div>
        </div>
      </aside>

      <main className="auth-form-col">
        <div className="auth-form-header">
          <div className="auth-mobile-logo">
            <MessageCircle size={22} strokeWidth={2.4} />
            <span>PulseChat</span>
          </div>
          <h2>{title}</h2>
          <p>{subtitle}</p>
        </div>
        {children}
      </main>
    </div>
  );
}
