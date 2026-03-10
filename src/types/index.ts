export interface UserProfile {
  _id?: string;
  id?: string;
  clerk_user_id: string;
  email: string;
  name?: string | null;
  date_of_birth?: string | null;
  gender?: string | null;
  phone_number?: string | null;
  location?: string | null;
  photo_url?: string | null;
  is_registered: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface ChatMessage {
  _id?: string;
  id?: string;
  sender_id: string;
  receiver_id: string;
  original_message: string;
  modified_message: string | null;
  is_tampered: boolean;
  similarity_score: number | null;
  message_type: "text" | "voice" | "video" | "image" | "file";
  content?: string;
  deleted?: boolean;
  for_review?: boolean;
  file_name?: string;
  file_type?: string;
  created_at: string;
  sender?: UserProfile;
  receiver?: UserProfile;
}

export interface SecurityLog {
  _id?: string;
  id?: string;
  user_id: string | null;
  log_type:
    | "unauthorized_access"
    | "suspicious_login"
    | "malware"
    | "network_anomaly"
    | "mitm_attack";
  phone_number: string | null;
  description: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface SocketMessage {
  id?: string;
  senderId: string;
  receiverId: string;
  message: string;
  messageType: "text" | "voice" | "video" | "image" | "file";
  timestamp: string;
  isTampered?: boolean;
  originalMessage?: string;
  modifiedMessage?: string;
  similarityScore?: number;
  forHackerReview?: boolean;
  fileData?: string;
  fileName?: string;
  fileType?: string;
}

export interface SecurityAlert {
  type: "warning" | "danger";
  title: string;
  message: string;
  originalMessage?: string;
  modifiedMessage?: string;
  similarityScore?: number;
  path?: string;
}

export interface LoginEvent {
  id: string;
  phone_number: string;
  timestamp: string;
  event_type:
    | "login"
    | "logout"
    | "suspicious_login"
    | "session_start"
    | "session_end";
  location: string;
  ip_address: string;
  device: string;
  status: "normal" | "suspicious" | "flagged";
  actor_id?: string;
  actor_name?: string;
}

export interface HackerActivity {
  id: string;
  phone_number: string;
  timestamp: string;
  activity_type:
    | "message_modification"
    | "unauthorized_access"
    | "file_access"
    | "data_exfiltration";
  modified_by: string;
  chat_modification?: {
    message_id: string;
    original_message: string;
    modified_message: string;
    similarity_score: number;
    modification_time: string;
  };
  description: string;
  severity: "low" | "medium" | "high" | "critical";
}

export interface LoginSecurityStatus {
  phone_number: string;
  is_currently_logged_in: boolean;
  last_login_time: string;
  last_logout_time?: string;
  current_session_duration_minutes?: number;
  suspicious_activity_count: number;
  security_level: "secure" | "warning" | "critical";
  risk_factors: string[];
}
