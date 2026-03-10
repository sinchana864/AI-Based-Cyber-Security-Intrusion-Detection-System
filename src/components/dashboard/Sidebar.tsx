import { useState, useEffect } from "react";
import { useUser, UserButton } from "@clerk/clerk-react";
import { Shield, Users, Settings } from "lucide-react";
import { api } from "../../lib/api";
import { UserProfile as UserProfileType } from "../../types";
import { useApp } from "../../context/AppContext";
import UserProfile from "./UserProfile";
import UserDetails from "./UserDetails";

interface SidebarProps {
  selectedUser: UserProfileType | null;
  onSelectUser: (user: UserProfileType) => void;
  onOpenSecurityDashboard: () => void;
  onOpenHackerReview?: () => void;
  onToggleSidebar?: () => void;
}

export default function Sidebar({
  selectedUser,
  onSelectUser,
  onOpenSecurityDashboard,
  onOpenHackerReview,
}: SidebarProps) {
  const { user } = useUser();
  const { currentUserProfile, hackerMode, toggleHackerMode } = useApp();
  const [activeUsers, setActiveUsers] = useState<UserProfileType[]>([]);
  const [showUserProfile, setShowUserProfile] = useState(false);
  const [showUserDetails, setShowUserDetails] = useState(false);
  const [userDetailsUser, setUserDetailsUser] =
    useState<UserProfileType | null>(null);

  useEffect(() => {
    fetchActiveUsers();
  }, [user, currentUserProfile]);

  const fetchActiveUsers = async () => {
    if (!user) return;
    try {
      const users = await api.getUsers(user.id, 20);
      // Also fetch currently connected user ids from server
      let activeIds: string[] = [];
      try {
        activeIds = await api.getActiveUsers();
      } catch (err) {
        console.warn("Failed to fetch active user ids:", err);
      }

      const hiddenEmails = [
        "priyamanjunath009@gmail.com",
        "sinchanahk44@gmail.com",
        "siddeshyadav353@gmail.com",
      ];

      // If current user is in the restricted list, show empty user list
      if (hiddenEmails.includes(currentUserProfile?.email || "")) {
        setActiveUsers([]);
        return;
      }

      const merged = (users || [])
        .filter((u: any) => !hiddenEmails.includes(u.email))
        .map((u: any) => ({
          ...u,
          online:
            activeIds.includes(u.clerk_user_id) ||
            activeIds.includes(u.id || ""),
        }));
      setActiveUsers(merged);
    } catch (err) {
      console.error("Error fetching users:", err);
    }
  };

  return (
    <>
      <div className="w-full md:w-80 h-screen bg-white border-r border-slate-200 flex flex-col overflow-y-auto">
        <div className="p-3 sm:p-4 md:p-6 border-b border-slate-200">
          <div className="flex items-center justify-between mb-4 gap-2">
            <h1
              onClick={() => {
                const authorizedEmails = [
                  "priyamanjunath009@gmail.com",
                  "sinchanahk44@gmail.com",
                  "siddeshyadav353@gmail.com",
                ];
                if (
                  authorizedEmails.includes(currentUserProfile?.email || "")
                ) {
                  onOpenHackerReview
                    ? onOpenHackerReview()
                    : onOpenSecurityDashboard();
                }
              }}
              title="Open Hacker Review"
              className="text-lg sm:text-2xl font-bold text-slate-800 cursor-pointer"
            >
              SecureChat
            </h1>
            <div className="scale-75 sm:scale-100 origin-right">
              <UserButton afterSignOutUrl="/" />
            </div>
          </div>

          <button
            onClick={() => setShowUserProfile(true)}
            className="w-full flex items-center space-x-2 sm:space-x-3 bg-slate-50 p-2 sm:p-3 rounded-lg hover:bg-slate-100 transition cursor-pointer"
          >
            {currentUserProfile?.photo_url ? (
              <img
                src={currentUserProfile.photo_url}
                alt={currentUserProfile.name || "User"}
                className="w-10 sm:w-14 h-10 sm:h-14 rounded-full object-cover border-2 border-blue-500 flex-shrink-0"
              />
            ) : (
              <div className="w-10 sm:w-14 h-10 sm:h-14 rounded-full bg-blue-500 flex items-center justify-center text-white font-bold text-lg sm:text-xl flex-shrink-0">
                {currentUserProfile?.name?.[0] || "U"}
              </div>
            )}
            <div className="flex-1 text-left min-w-0">
              <p className="font-semibold text-sm sm:text-base text-slate-800 truncate">
                {currentUserProfile?.name}
              </p>
              <p className="text-xs sm:text-sm text-slate-500 truncate">
                {currentUserProfile?.email}
              </p>
            </div>
            <Settings className="w-4 sm:w-5 h-4 sm:h-5 text-slate-400 flex-shrink-0" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-3 sm:p-4">
          <div className="flex items-center justify-between mb-4 gap-2">
            <div className="flex items-center space-x-2">
              <Users className="w-4 sm:w-5 h-4 sm:h-5 text-slate-600 flex-shrink-0" />
              <h2
                onClick={() => toggleHackerMode()}
                title="Toggle Hacker Mode"
                className={`font-semibold text-sm sm:text-base cursor-pointer text-slate-700 ${
                  hackerMode ? "underline" : ""
                }`}
              >
                Active Users
              </h2>
            </div>
            <span className="bg-green-100 text-green-700 text-xs px-2 py-1 rounded-full flex-shrink-0">
              {activeUsers.length}
            </span>
          </div>

          <div className="space-y-2">
            {activeUsers.map((activeUser) => (
              <button
                key={
                  activeUser.clerk_user_id || activeUser.id || activeUser._id
                }
                onClick={() => onSelectUser(activeUser)}
                className={`w-full flex items-center space-x-2 sm:space-x-3 p-2 sm:p-3 rounded-lg transition ${
                  selectedUser?.clerk_user_id === activeUser.clerk_user_id
                    ? "bg-blue-50 border-2 border-blue-500"
                    : "bg-slate-50 hover:bg-slate-100 border-2 border-transparent"
                }`}
              >
                {activeUser.photo_url ? (
                  <img
                    src={activeUser.photo_url}
                    alt={activeUser.name || "User"}
                    className="w-10 sm:w-12 h-10 sm:h-12 rounded-full object-cover flex-shrink-0"
                  />
                ) : (
                  <div className="w-10 sm:w-12 h-10 sm:h-12 rounded-full bg-slate-300 flex items-center justify-center text-white font-bold text-sm sm:text-base flex-shrink-0">
                    {activeUser.name?.[0] || "U"}
                  </div>
                )}
                <div className="flex-1 text-left min-w-0">
                  <p className="font-medium text-sm sm:text-base text-slate-800 truncate">
                    {activeUser.name}
                  </p>
                  <p className="text-xs text-slate-500 truncate">
                    {activeUser.location}
                  </p>
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setUserDetailsUser(activeUser);
                    setShowUserDetails(true);
                  }}
                  title={
                    (activeUser as any).online
                      ? "View online user"
                      : "View offline user"
                  }
                  className={`w-3 h-3 rounded-full flex-shrink-0 ${
                    (activeUser as any).online ? "bg-green-500" : "bg-slate-300"
                  }`}
                />
              </button>
            ))}
          </div>
        </div>

        <div className="p-3 sm:p-4 border-slate-200 space-y-2 sm:space-y-3">
          <button
            onClick={onOpenSecurityDashboard}
            className="w-full bg-blue-600 text-white py-2 sm:py-3 text-sm sm:text-base rounded-lg font-semibold hover:bg-blue-700 transition flex items-center justify-center space-x-2"
          >
            <Shield className="w-4 sm:w-5 h-4 sm:h-5" />
            <span className="hidden sm:inline">SECURITY DASHBOARD</span>
            <span className="sm:hidden">SECURITY</span>
          </button>
        </div>
      </div>

      {showUserProfile && (
        <UserProfile onClose={() => setShowUserProfile(false)} />
      )}
      {showUserDetails && userDetailsUser && (
        <UserDetails
          user={userDetailsUser}
          onClose={() => setShowUserDetails(false)}
        />
      )}
    </>
  );
}
