// Determine API base URL based on environment
function getAPIBaseURL(): string {
  // If env variable is set, use it
  if (import.meta.env.VITE_API_URL) {
    return import.meta.env.VITE_API_URL;
  }

  // If running on localhost/127.0.0.1, default to localhost
  const host = window.location.hostname;
  if (host === "localhost" || host === "127.0.0.1") {
    return "http://localhost:3001/api";
  }

  // For mobile/other devices accessing by IP or hostname
  // Try to construct the API URL using the same host as the frontend
  const protocol = window.location.protocol;
  const port = 3001; // Backend port
  return `${protocol}//${window.location.hostname}:${port}/api`;
}

const API_BASE_URL = getAPIBaseURL();

export interface UserProfile {
  _id?: string;
  clerk_user_id: string;
  email: string;
  name?: string;
  date_of_birth?: string;
  gender?: string;
  phone_number?: string;
  location?: string;
  photo_url?: string;
  is_registered: boolean;
  created_at?: string;
  updated_at?: string;
}

export const api = {
  // Create or fetch user profile
  async createOrFetchUser(
    clerk_user_id: string,
    email: string,
    photo_url?: string,
    name?: string
  ): Promise<UserProfile> {
    const response = await fetch(`${API_BASE_URL}/users`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clerk_user_id, email, photo_url, name }),
    });

    if (!response.ok) {
      throw new Error(`Failed to create/fetch user: ${response.statusText}`);
    }

    return response.json();
  },

  // Get user profile
  async getUser(clerk_user_id: string): Promise<UserProfile> {
    const response = await fetch(`${API_BASE_URL}/users/${clerk_user_id}`);

    if (!response.ok) {
      throw new Error(`Failed to fetch user: ${response.statusText}`);
    }

    return response.json();
  },

  // Update user profile
  async updateUser(
    clerk_user_id: string,
    updates: Partial<UserProfile>
  ): Promise<UserProfile> {
    const response = await fetch(`${API_BASE_URL}/users/${clerk_user_id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updates),
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(
        `Failed to update user: ${errorData.error || response.statusText}`
      );
    }

    return response.json();
  },

  // List active users (registered)
  async getUsers(
    excludeClerkUserId?: string,
    limit = 10
  ): Promise<UserProfile[]> {
    const params = new URLSearchParams();
    if (excludeClerkUserId) params.set("exclude", excludeClerkUserId);
    params.set("limit", String(limit));

    const response = await fetch(`${API_BASE_URL}/users?${params.toString()}`);
    if (!response.ok) {
      throw new Error(`Failed to list users: ${response.statusText}`);
    }
    return response.json();
  },

  // Get currently connected clerk_user_ids from server
  async getActiveUsers(): Promise<string[]> {
    const response = await fetch(`${API_BASE_URL}/active-users`);
    if (!response.ok) {
      throw new Error(`Failed to fetch active users: ${response.statusText}`);
    }
    return response.json();
  },

  // Get messages between two users (by clerk_user_id)
  async getMessages(userA: string, userB: string): Promise<any[]> {
    const params = new URLSearchParams({ userA, userB });
    const response = await fetch(
      `${API_BASE_URL}/messages?${params.toString()}`
    );
    if (!response.ok) {
      throw new Error(`Failed to fetch messages: ${response.statusText}`);
    }
    return response.json();
  },

  // Get login logs for a phone number
  async getLoginLogs(phone: string): Promise<any[]> {
    const params = new URLSearchParams({ phone });
    const response = await fetch(
      `${API_BASE_URL}/security/login-logs?${params.toString()}`
    );
    if (!response.ok) {
      throw new Error(`Failed to fetch login logs: ${response.statusText}`);
    }
    return response.json();
  },

  // Query server-recorded attacks between two users
  async getAttack(source: string, dest: string): Promise<any | null> {
    const params = new URLSearchParams({ source, dest });
    const response = await fetch(
      `${API_BASE_URL}/security/attacks?${params.toString()}`
    );
    if (!response.ok) {
      throw new Error(`Failed to fetch attack: ${response.statusText}`);
    }
    return response.json();
  },

  /**
   * Posts a login log to the server.
   * @param log LoginLog object to post
   */
  postLoginLog: async (log: any) => {
    // Replace with your actual API endpoint
    const response = await fetch("/api/login-logs", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(log),
    });
    if (!response.ok) {
      throw new Error("Failed to post login log");
    }
    return await response.json();
  },

  // Get hacker activities for a phone number
  async getHackerActivities(phone: string): Promise<any[]> {
    const params = new URLSearchParams({ phone });
    const response = await fetch(
      `${API_BASE_URL}/security/hacker-activities?${params.toString()}`
    );
    if (!response.ok) {
      console.warn("Failed to fetch hacker activities");
      return [];
    }
    return response.json();
  },

  // Get login security status for a phone number
  async getLoginSecurityStatus(phone: string): Promise<any> {
    const params = new URLSearchParams({ phone });
    const response = await fetch(
      `${API_BASE_URL}/security/login-status?${params.toString()}`
    );
    if (!response.ok) {
      console.warn("Failed to fetch login security status");
      return null;
    }
    return response.json();
  },

  // Get login and logout events for a phone number
  async getLoginLogoutEvents(phone: string): Promise<any[]> {
    const params = new URLSearchParams({ phone });
    const response = await fetch(
      `${API_BASE_URL}/security/login-logout-events?${params.toString()}`
    );
    if (!response.ok) {
      console.warn("Failed to fetch login/logout events");
      return [];
    }
    return response.json();
  },
};
