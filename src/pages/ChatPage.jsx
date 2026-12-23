import { ChatProvider, useChat } from '../context/ChatContext';
import ConnectionBanner from '../components/common/ConnectionBanner';
import Sidebar from '../components/chat/Sidebar';
import ChatWindow from '../components/chat/ChatWindow';
import RightPanel from '../components/chat/RightPanel';

/**
 * Main messaging dashboard: three columns on desktop, collapsible two-column
 * on tablet, single-screen switching on mobile.
 */
export default function ChatPage() {
  return (
    <ChatProvider>
      <ChatLayout />
    </ChatProvider>
  );
}

function ChatLayout() {
  const { activeId, rightPanelOpen } = useChat();

  return (
    <div className="app-shell">
      <ConnectionBanner />
      <div
        className={`app-columns ${activeId ? 'chat-open' : ''} ${rightPanelOpen ? 'panel-open' : ''}`}
      >
        <Sidebar />
        <ChatWindow />
        <RightPanel />
      </div>
    </div>
  );
}
