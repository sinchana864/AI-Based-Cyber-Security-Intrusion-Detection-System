import {
  createContext,
  useContext,
  useState,
  useEffect,
  ReactNode,
} from "react";
import { useUser } from "@clerk/clerk-react";
import { api } from "../lib/api";
import { UserProfile, SecurityAlert } from "../types";
import { initSocket, disconnectSocket, getSocket } from "../lib/socket";

interface AppContextType {
  currentUserProfile: UserProfile | null;
  isRegistrationComplete: boolean;
  setIsRegistrationComplete: (value: boolean) => void;
  refreshUserProfile: () => Promise<void>;
  securityAlert: SecurityAlert | null;
  setSecurityAlert: (alert: SecurityAlert | null) => void;
  hackerMode: boolean;
  toggleHackerMode: () => void;
  // Unread message counts keyed by clerk_user_id
  unreadCounts: Record<string, number>;
  incrementUnread: (userId: string) => void;
  clearUnread: (userId: string) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider = ({ children }: { children: ReactNode }) => {
  const { user, isLoaded } = useUser();
  const [currentUserProfile, setCurrentUserProfile] =
    useState<UserProfile | null>(null);
  const [isRegistrationComplete, setIsRegistrationComplete] = useState(false);
  const [securityAlert, setSecurityAlert] = useState<SecurityAlert | null>(
    null
  );
  const [hackerMode, setHackerMode] = useState(false);
  const [unreadCounts, setUnreadCounts] = useState<Record<string, number>>({});

  const incrementUnread = (userId: string) => {
    if (!userId) return;
    setUnreadCounts((prev) => ({ ...prev, [userId]: (prev[userId] || 0) + 1 }));
  };

  const clearUnread = (userId: string) => {
    if (!userId) return;
    setUnreadCounts((prev) => {
      if (!prev[userId]) return prev;
      const copy = { ...prev };
      delete copy[userId];
      return copy;
    });
  };

  const toggleHackerMode = () => {
    setHackerMode((prev) => !prev);
    const socket = getSocket();
    if (socket) {
      socket.emit("toggle-hacker-mode", { enabled: !hackerMode });
    }
  };

  const refreshUserProfile = async () => {
    if (!user) return;

    try {
      const userProfile = await api.getUser(user.id);
      setCurrentUserProfile(userProfile);
      setIsRegistrationComplete(userProfile.is_registered);
    } catch (error) {
      console.error("Error fetching user profile:", error);
    }
  };

  useEffect(() => {
    if (!isLoaded || !user) {
      setCurrentUserProfile(null);
      setIsRegistrationComplete(false);
      disconnectSocket();
      return;
    }

    const createOrFetchProfile = async () => {
      try {
        const userProfile = await api.createOrFetchUser(
          user.id,
          user.primaryEmailAddress?.emailAddress || "",
          user.imageUrl,
          user.fullName || ""
        );
        setCurrentUserProfile(userProfile);
        setIsRegistrationComplete(userProfile.is_registered);
      } catch (error) {
        console.error("Error creating/fetching user profile:", error);
      }
    };

    const initializeSocket = async () => {
      if (user.id) {
        await initSocket(user.id);
      }
    };

    createOrFetchProfile();
    initializeSocket();

    return () => {
      disconnectSocket();
    };
  }, [user, isLoaded]);

  const value: AppContextType = {
    currentUserProfile,
    isRegistrationComplete,
    setIsRegistrationComplete,
    refreshUserProfile,
    securityAlert,
    setSecurityAlert,
    hackerMode,
    toggleHackerMode,
    unreadCounts,
    incrementUnread,
    clearUnread,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (context === undefined) {
    throw new Error("useApp must be used within an AppProvider");
  }
  return context;
};
