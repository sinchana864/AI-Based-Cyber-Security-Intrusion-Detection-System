import { useState } from "react";
import Sidebar from "./Sidebar";
import ChatWindow from "./ChatWindow";
import SecurityDashboard from "./SecurityDashboard";
import HackerReview from "./HackerReview";
import { UserProfile } from "../../types";

export default function Dashboard() {
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);
  const [showSecurityDashboard, setShowSecurityDashboard] = useState(false);
  const [showHackerReview, setShowHackerReview] = useState(false);
  const [showSidebar, setShowSidebar] = useState(true);

  if (showHackerReview) {
    return <HackerReview onBack={() => setShowHackerReview(false)} />;
  }

  if (showSecurityDashboard) {
    return <SecurityDashboard onBack={() => setShowSecurityDashboard(false)} />;
  }

  return (
    <div className="h-screen flex bg-slate-100 flex-col md:flex-row">
      {/* Sidebar - Hidden on mobile by default, visible on desktop */}
      <div
        className={`${
          showSidebar ? "block" : "hidden"
        } md:block w-full md:w-80`}
      >
        <Sidebar
          selectedUser={selectedUser}
          onSelectUser={(user) => {
            setSelectedUser(user);
            setShowSidebar(false); // Hide sidebar on mobile after selection
          }}
          onOpenSecurityDashboard={() => setShowSecurityDashboard(true)}
          onOpenHackerReview={() => setShowHackerReview(true)}
          onToggleSidebar={() => setShowSidebar(!showSidebar)}
        />
      </div>

      {/* Chat Window - Full width on mobile when sidebar is hidden */}
      <div className="flex-1 flex flex-col md:flex-col overflow-hidden">
        <ChatWindow
          selectedUser={selectedUser}
          onShowSidebar={() => setShowSidebar(true)}
        />
      </div>
    </div>
  );
}
