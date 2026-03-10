import { useState, useEffect, useRef } from "react";
import {
  Send,
  Camera,
  Video,
  Mic,
  AlertTriangle,
  Trash,
  Image as ImageIcon,
  ArrowLeft,
} from "lucide-react";
import { UserProfile, ChatMessage, SocketMessage } from "../../types";
import { useApp } from "../../context/AppContext";
import { getSocket } from "../../lib/socket";
import { api } from "../../lib/api";
import SecurityAlert from "./SecurityAlert";
import UserDetails from "./UserDetails";
import { transformMessage } from "../../utils/hackerModeUtils";

interface ChatWindowProps {
  selectedUser: UserProfile | null;
  onShowSidebar?: () => void;
}

export default function ChatWindow({
  selectedUser,
  onShowSidebar,
}: ChatWindowProps) {
  const { currentUserProfile, securityAlert, setSecurityAlert, hackerMode } =
    useApp();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [isUserScrolledUp, setIsUserScrolledUp] = useState(false);
  const [isRecordingAudio, setIsRecordingAudio] = useState(false);
  const [isRecordingVideo, setIsRecordingVideo] = useState(false);
  const [showUserDetails, setShowUserDetails] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const genericFileInputRef = useRef<HTMLInputElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement | null>(null);
  const previewVideoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (selectedUser && currentUserProfile) {
      loadMessages();
      setupSocketListeners();
    }

    return () => {
      // Clean up socket listeners when component unmounts or user changes
      const socket = getSocket();
      if (socket) {
        console.log("[CLEANUP] Removing old socket listeners");
        socket.off("receive-message");
        socket.off("message-deleted");
        socket.off("message-restored");
      }
    };
  }, [selectedUser, currentUserProfile]);

  useEffect(() => {
    // Auto-scroll only when user is at/near bottom. If user scrolled up,
    // respect their position so they can read earlier messages.
    if (!isUserScrolledUp) scrollToBottom();
  }, [messages, isUserScrolledUp]);

  const scrollToBottom = () => {
    // Prefer scrolling the container directly for more control
    const el = messagesContainerRef.current;
    if (el) {
      el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    } else {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  };

  const loadMessages = async () => {
    if (!selectedUser || !currentUserProfile) return;
    try {
      const msgs = await api.getMessages(
        currentUserProfile.clerk_user_id,
        selectedUser.clerk_user_id
      );
      setMessages(msgs || []);
    } catch (err) {
      console.error("Error loading messages:", err);
    }
  };

  const setupSocketListeners = () => {
    const socket = getSocket();
    if (!socket) return;

    socket.on(
      "receive-message",
      (data: SocketMessage & { riskLevel?: string }) => {
        console.log(
          `[RECEIVE] Message type: ${data.messageType}, size: ${
            data.message?.length || 0
          } chars`
        );

        if (data.isTampered && data.originalMessage && data.modifiedMessage) {
          const riskText = data.similarityScore
            ? data.similarityScore < 80
              ? "HIGH RISK"
              : "LOW RISK"
            : "UNKNOWN RISK";
          setSecurityAlert({
            type: "danger",
            title: "SECURITY ALERT: Message Integrity Compromised!",
            message: `A Man-in-the-Middle attack has been detected. ${riskText} - similarity ${data.similarityScore}%`,
            originalMessage: data.originalMessage,
            modifiedMessage: data.modifiedMessage,
            similarityScore: data.similarityScore,
            path: `${currentUserProfile?.name} → [HACKER NODE] → ${selectedUser?.name}`,
          });
        }

        const newMsg: ChatMessage = {
          id: data.id || crypto.randomUUID(),
          sender_id: data.senderId,
          receiver_id: data.receiverId,
          // Prefer a provided file name for attachments, otherwise fall back to original message/text
          original_message:
            data.fileName || data.originalMessage || data.message,
          // For media/file messages the server may send binary/base64 in `fileData`.
          // Prefer that for inline rendering; otherwise fall back to `message`.
          content: (data.fileData as string) || data.message,
          modified_message: data.modifiedMessage || null,
          is_tampered: data.isTampered || false,
          similarity_score: data.similarityScore || null,
          message_type: data.messageType,
          file_name: data.fileName,
          file_type: data.fileType,
          created_at: data.timestamp,
          deleted: false,
        };

        console.log(
          `[RECEIVE] Added message to chat (type: ${
            data.messageType
          }), fileName: ${data.fileName}, fileType: ${
            data.fileType
          }, hasFileData: ${!!data.fileData}`
        );
        // Append incoming message at bottom
        setMessages((prev) => [...prev, newMsg]);
      }
    );

    return () => {
      socket.off("receive-message");
      socket.off("message-deleted");
    };
  };

  // listen for deletion events
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;
    const onDeleted = (payload: { messageId: string; deleted?: boolean }) => {
      const { messageId } = payload;
      setMessages((prev) =>
        prev.map((m) =>
          m.id === String(messageId)
            ? {
                ...m,
                original_message: "[message deleted]",
                modified_message: null,
                content: "",
                deleted: true,
              }
            : m
        )
      );
    };

    const onRestored = (payload: { messageId: string; deleted?: boolean }) => {
      const { messageId } = payload;
      setMessages((prev) =>
        prev.map((m) =>
          m.id === String(messageId)
            ? {
                ...m,
                original_message: "[message restored]",
                deleted: false,
              }
            : m
        )
      );
    };

    socket.on("message-deleted", onDeleted);
    socket.on("message-restored", onRestored);
    return () => {
      socket.off("message-deleted", onDeleted);
      socket.off("message-restored", onRestored);
    };
  }, []);

  const sendMessage = async () => {
    if (!newMessage.trim() || !selectedUser || !currentUserProfile) return;

    const socket = getSocket();
    if (!socket) return;

    // Transform message based on hacker mode
    const transformedMessage = transformMessage(newMessage, hackerMode);
    const isModified = transformedMessage !== newMessage;

    const forHackerReview = !!hackerMode;

    const messageData: SocketMessage & { forHackerReview?: boolean } = {
      senderId: currentUserProfile.clerk_user_id,
      receiverId: selectedUser.clerk_user_id,
      message: transformedMessage,
      messageType: "text",
      timestamp: new Date().toISOString(),
      isTampered: isModified,
      originalMessage: isModified ? newMessage : newMessage,
      modifiedMessage: isModified ? transformedMessage : undefined,
      forHackerReview,
    };

    socket.emit("send-message", messageData);

    const optimisticMessage: ChatMessage = {
      id: crypto.randomUUID(),
      sender_id: currentUserProfile.clerk_user_id,
      receiver_id: selectedUser.clerk_user_id,
      original_message: newMessage,
      modified_message: isModified ? transformedMessage : null,
      is_tampered: isModified,
      for_review: forHackerReview,
      similarity_score: null,
      message_type: "text",
      created_at: new Date().toISOString(),
    };

    // Append optimistic message at bottom
    setMessages((prev) => [...prev, optimisticMessage]);
    setNewMessage("");
  };

  const sendMediaMessage = async (
    dataUrl: string,
    mediaType: "image" | "voice" | "video" | "file",
    label?: string,
    mimeType?: string
  ) => {
    if (!selectedUser || !currentUserProfile) return;
    const socket = getSocket();
    if (!socket) return;

    // Determine the actual MIME type
    let actualMimeType = mimeType || "application/octet-stream";
    if (!mimeType) {
      if (mediaType === "image") {
        actualMimeType = "image/jpeg";
      } else if (mediaType === "video") {
        actualMimeType = "video/webm";
      } else if (mediaType === "voice") {
        actualMimeType = "audio/webm";
      }
    }

    // If hacker mode is on and it's an image/video/document, send to hacker review
    if (
      hackerMode &&
      (mediaType === "image" || mediaType === "video" || mediaType === "file")
    ) {
      const reviewId = crypto.randomUUID();
      const hackerReviewPayload = {
        reviewId,
        senderId: currentUserProfile.clerk_user_id,
        receiverId: selectedUser.clerk_user_id,
        originalMessage: label || `${mediaType.toUpperCase()} file`,
        messageType: mediaType,
        timestamp: new Date().toISOString(),
        fileData: dataUrl,
        fileName: label || `${mediaType}_${Date.now()}`,
        fileType: actualMimeType,
      };

      console.log(
        `[HACKER MODE] Intercepting ${mediaType} for review:`,
        hackerReviewPayload
      );
      socket.emit("hacker-intercept-message", hackerReviewPayload);

      // Show optimistic message but mark as pending review
      const optimisticMessage: ChatMessage = {
        id: crypto.randomUUID(),
        sender_id: currentUserProfile.clerk_user_id,
        receiver_id: selectedUser.clerk_user_id,
        original_message: `[PENDING REVIEW] ${
          label || `${mediaType.toUpperCase()} file`
        }`,
        content: dataUrl,
        modified_message: null,
        is_tampered: false,
        similarity_score: null,
        message_type: mediaType,
        created_at: new Date().toISOString(),
      };

      console.log(
        `[${mediaType.toUpperCase()}] Added optimistic message to chat (pending review)`
      );
      setMessages((prev) => [...prev, optimisticMessage]);
      return;
    }

    // Normal flow for non-hacker mode or voice messages
    const messageData: SocketMessage = {
      senderId: currentUserProfile.clerk_user_id,
      receiverId: selectedUser.clerk_user_id,
      message: dataUrl,
      messageType: mediaType,
      timestamp: new Date().toISOString(),
    };

    console.log(
      `[${mediaType.toUpperCase()}] Emitting message (${dataUrl.length} chars)`
    );
    socket.emit("send-message", messageData);

    const optimisticMessage: ChatMessage = {
      id: crypto.randomUUID(),
      sender_id: currentUserProfile.clerk_user_id,
      receiver_id: selectedUser.clerk_user_id,
      original_message: label || `${mediaType.toUpperCase()} file`,
      content: dataUrl,
      modified_message: null,
      is_tampered: false,
      similarity_score: null,
      message_type: mediaType,
      created_at: new Date().toISOString(),
    };

    console.log(
      `[${mediaType.toUpperCase()}] Added optimistic message to chat`
    );
    // Append optimistic media message at bottom
    setMessages((prev) => [...prev, optimisticMessage]);
  };

  const toggleDelete = (message: ChatMessage) => {
    if (!message || !currentUserProfile) return;
    const socket = getSocket();
    if (!socket) return;

    if (!message.deleted) {
      // delete
      setMessages((prev) =>
        prev.map((m) =>
          m.id === String(message.id)
            ? {
                ...m,
                original_message: "[message deleted]",
                modified_message: null,
                content: "",
                deleted: true,
              }
            : m
        )
      );

      try {
        socket.emit("delete-message", {
          messageId: String(message.id),
          requesterId: currentUserProfile.clerk_user_id,
        });
      } catch (err) {
        console.error("Failed to emit delete-message:", err);
      }
    } else {
      // restore
      // optimistic: mark as restored with placeholder until server confirms
      setMessages((prev) =>
        prev.map((m) =>
          m.id === String(message.id)
            ? {
                ...m,
                original_message: "[message restored]",
                deleted: false,
              }
            : m
        )
      );

      try {
        socket.emit("restore-message", {
          messageId: String(message.id),
          requesterId: currentUserProfile.clerk_user_id,
        });
      } catch (err) {
        console.error("Failed to emit restore-message:", err);
      }
    }
  };

  const onImageButtonClick = () => {
    if (!fileInputRef.current) return;
    fileInputRef.current.value = "";
    fileInputRef.current.click();
  };

  const onFileButtonClick = () => {
    if (!genericFileInputRef.current) return;
    genericFileInputRef.current.value = "";
    genericFileInputRef.current.click();
  };

  const handleGenericFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      sendMediaMessage(dataUrl, "file", file.name, file.type);
    };
    reader.readAsDataURL(file);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      sendMediaMessage(dataUrl, "image", file.name, file.type);
    };
    reader.readAsDataURL(file);
  };

  const startAudioRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      // Use lower bitrate for smaller file size: 64kbps instead of default
      const mr = new MediaRecorder(stream, {
        mimeType: "audio/webm;codecs=opus",
        audioBitsPerSecond: 64000, // 64 kbps
      });
      recordedChunksRef.current = [];
      mr.ondataavailable = (ev) => {
        if (ev.data.size > 0) {
          console.log(`[AUDIO] Chunk received: ${ev.data.size} bytes`);
          recordedChunksRef.current.push(ev.data);
        }
      };
      mr.onstop = async () => {
        const blob = new Blob(recordedChunksRef.current, {
          type: "audio/webm;codecs=opus",
        });
        console.log(`[AUDIO] Total blob size: ${blob.size} bytes`);
        const reader = new FileReader();
        reader.onload = () => {
          const dataUrl = String(reader.result || "");
          console.log(`[AUDIO] Data URL length: ${dataUrl.length} characters`);
          sendMediaMessage(dataUrl, "voice", "voice-note.webm");
        };
        reader.onerror = () => {
          console.error("[AUDIO] FileReader error:", reader.error);
        };
        reader.readAsDataURL(blob);
        // stop tracks
        stream.getTracks().forEach((t) => t.stop());
        mediaRecorderRef.current = null;
        setIsRecordingAudio(false);
      };
      mediaRecorderRef.current = mr;
      mr.start();
      setIsRecordingAudio(true);
    } catch (err) {
      console.error("[AUDIO] Recording failed:", err);
      alert("Unable to access microphone");
    }
  };

  const stopAudioRecording = () => {
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== "inactive"
    ) {
      mediaRecorderRef.current.stop();
    }
  };

  const toggleAudioRecording = () => {
    if (!isRecordingAudio) startAudioRecording();
    else stopAudioRecording();
  };

  const startVideoRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480 }, // Reduce resolution to reduce file size
        audio: true,
      });
      if (previewVideoRef.current) previewVideoRef.current.srcObject = stream;
      // Use lower bitrate for video: 500kbps
      const mr = new MediaRecorder(stream, {
        mimeType: "video/webm",
        videoBitsPerSecond: 500000, // 500 kbps
      });
      recordedChunksRef.current = [];
      mr.ondataavailable = (ev) => {
        if (ev.data.size > 0) {
          console.log(`[VIDEO] Chunk received: ${ev.data.size} bytes`);
          recordedChunksRef.current.push(ev.data);
        }
      };
      mr.onstop = async () => {
        const blob = new Blob(recordedChunksRef.current, {
          type: "video/webm",
        });
        console.log(`[VIDEO] Total blob size: ${blob.size} bytes`);
        const reader = new FileReader();
        reader.onload = () => {
          const dataUrl = String(reader.result || "");
          console.log(`[VIDEO] Data URL length: ${dataUrl.length} characters`);
          sendMediaMessage(dataUrl, "video", "video-note.webm");
        };
        reader.onerror = () => {
          console.error("[VIDEO] FileReader error:", reader.error);
        };
        reader.readAsDataURL(blob);
        // stop tracks
        stream.getTracks().forEach((t) => t.stop());
        mediaRecorderRef.current = null;
        setIsRecordingVideo(false);
        if (previewVideoRef.current) previewVideoRef.current.srcObject = null;
      };
      mediaRecorderRef.current = mr;
      mr.start();
      setIsRecordingVideo(true);
    } catch (err) {
      console.error("[VIDEO] Recording failed:", err);
      alert("Unable to access camera for recording");
    }
  };

  const stopVideoRecording = () => {
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== "inactive"
    ) {
      mediaRecorderRef.current.stop();
    }
  };

  const toggleVideoRecording = () => {
    if (!isRecordingVideo) startVideoRecording();
    else stopVideoRecording();
  };

  if (!selectedUser) {
    return (
      <div className="flex-1 flex items-center justify-center bg-slate-50">
        <div className="text-center px-4">
          <div className="w-16 sm:w-24 h-16 sm:h-24 bg-slate-200 rounded-full mx-auto mb-4 flex items-center justify-center">
            <Camera className="w-8 sm:w-12 h-8 sm:h-12 text-slate-400" />
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-700 mb-2">
            SecureChat IDS
          </h2>
          <p className="text-sm sm:text-base text-slate-500">
            Select a user to start chatting
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col bg-white relative min-h-0">
      {securityAlert && (
        <SecurityAlert
          alert={securityAlert}
          onClose={() => setSecurityAlert(null)}
        />
      )}

      <div
        className="bg-white border-b border-slate-200 p-3 sm:p-4 flex items-center space-x-2 sm:space-x-4 cursor-pointer hover:bg-slate-50"
        onClick={() => setShowUserDetails(true)}
        title="View user details"
      >
        {/* Back button for mobile */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            onShowSidebar?.();
          }}
          className="md:hidden flex-shrink-0"
          title="Back to users"
        >
          <ArrowLeft className="w-5 sm:w-6 h-5 sm:h-6 text-slate-700" />
        </button>

        {selectedUser.photo_url ? (
          <img
            src={selectedUser.photo_url}
            alt={selectedUser.name || "User"}
            className="w-10 sm:w-12 h-10 sm:h-12 rounded-full object-cover flex-shrink-0"
          />
        ) : (
          <div className="w-10 sm:w-12 h-10 sm:h-12 rounded-full bg-blue-500 flex items-center justify-center text-white font-bold text-sm sm:text-base flex-shrink-0">
            {selectedUser.name?.[0] || "U"}
          </div>
        )}
        <div className="flex-1 min-w-0">
          <h2 className="font-semibold text-sm sm:text-base text-slate-800 truncate">
            {selectedUser.name}
          </h2>
          <p
            className={`text-xs sm:text-sm ${
              (selectedUser as any).online ? "text-green-600" : "text-slate-400"
            }`}
          >
            {(selectedUser as any).online ? "Online" : "Offline"}
            {selectedUser.phone_number ? ` · ${selectedUser.phone_number}` : ""}
          </p>
        </div>
      </div>

      {showUserDetails && (
        <UserDetails
          user={selectedUser}
          onClose={() => setShowUserDetails(false)}
        />
      )}

      <div
        ref={messagesContainerRef}
        onScroll={() => {
          const el = messagesContainerRef.current;
          if (!el) return;
          const atBottom =
            el.scrollHeight - el.scrollTop - el.clientHeight < 50;
          setIsUserScrolledUp(!atBottom);
        }}
        className="flex-1 min-h-0 overflow-y-auto p-2 sm:p-4 md:p-6 space-y-3 sm:space-y-4 bg-slate-50"
      >
        {messages.map((message) => {
          const isSent =
            message.sender_id === currentUserProfile?.clerk_user_id;
          const displayMessage =
            message.is_tampered && message.modified_message
              ? message.modified_message
              : message.original_message;

          return (
            <div
              key={message.id}
              className={`flex ${isSent ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-xs sm:max-w-md ${
                  isSent ? "order-1" : "order-2"
                }`}
              >
                <div
                  className={`px-4 py-3 rounded-2xl ${
                    message.is_tampered
                      ? "bg-red-100 border-2 border-red-500"
                      : isSent
                      ? "bg-blue-600 text-white"
                      : "bg-white border border-slate-200"
                  }`}
                >
                  {message.is_tampered && (
                    <div className="flex items-center space-x-2 mb-2 text-red-700">
                      <AlertTriangle className="w-4 h-4" />
                      <span className="text-xs font-bold">
                        {message.modified_message
                          ? "TAMPERED MESSAGE"
                          : "HACKER MODE"}
                      </span>
                    </div>
                  )}
                  <div className={message.is_tampered ? "text-red-900" : ""}>
                    {message.message_type === "image" ? (
                      <img
                        src={message.content || displayMessage}
                        alt={message.original_message}
                        className="max-w-xs rounded-md"
                      />
                    ) : message.message_type === "video" ? (
                      <div className="max-w-xs bg-slate-900 rounded-md overflow-hidden">
                        <video
                          src={message.content || displayMessage}
                          controls
                          className="w-full"
                        />
                        <div className="bg-slate-800 px-2 py-1 text-xs text-slate-300">
                          {message.original_message}
                        </div>
                      </div>
                    ) : message.message_type === "voice" ? (
                      <div className="max-w-sm bg-blue-50 dark:bg-slate-700 rounded-lg p-3 border border-blue-200 dark:border-slate-600">
                        {(() => {
                          console.log(
                            `[AUDIO RENDER] content exists: ${!!message.content}, displayMessage exists: ${!!displayMessage}, length: ${
                              (message.content || displayMessage)?.length || 0
                            }`
                          );
                          return null;
                        })()}
                        <div className="flex items-center space-x-2 mb-2">
                          <Mic className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                          <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                            Voice Note
                          </span>
                        </div>
                        <audio
                          src={message.content || displayMessage}
                          controls
                          controlsList="nodownload"
                          className="w-full h-8"
                          onError={(e) =>
                            console.error(
                              "[AUDIO] Playback error:",
                              (e.target as HTMLAudioElement).error
                            )
                          }
                          onLoadedMetadata={() =>
                            console.log("[AUDIO] Metadata loaded successfully")
                          }
                        />
                      </div>
                    ) : message.message_type === "file" ? (
                      <div className="max-w-sm bg-amber-50 dark:bg-slate-700 rounded-lg p-3 border border-amber-200 dark:border-slate-600">
                        <div className="flex items-start space-x-3">
                          <div className="flex-shrink-0 mt-1">
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              className="h-5 w-5 text-amber-600 dark:text-amber-400"
                              fill="none"
                              viewBox="0 0 24 24"
                              stroke="currentColor"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                              />
                            </svg>
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                              {message.original_message || "file"}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                              Click to download
                            </p>
                          </div>
                          <a
                            href={message.content || displayMessage}
                            download={message.original_message || "file"}
                            className="flex-shrink-0 ml-2 px-3 py-1 bg-amber-600 hover:bg-amber-700 text-white text-xs font-medium rounded"
                          >
                            ↓
                          </a>
                        </div>
                      </div>
                    ) : (
                      <>
                        <p>{displayMessage}</p>
                        {/* Display file attachment if present with text message */}
                        {(() => {
                          const hasFileAttachment =
                            message.file_name &&
                            message.content &&
                            message.message_type === "text";
                          console.log(
                            `[TEXT WITH FILE] file_name=${
                              message.file_name
                            }, content=${!!message.content}, type=${
                              message.message_type
                            }, shouldDisplay=${hasFileAttachment}`
                          );
                          return hasFileAttachment;
                        })() && (
                          <div className="mt-3">
                            {message.file_type?.startsWith("image/") ? (
                              <img
                                src={message.content}
                                alt={message.file_name}
                                className="max-w-xs rounded-md border border-slate-300"
                              />
                            ) : message.file_type?.startsWith("video/") ? (
                              <div className="max-w-xs bg-slate-900 rounded-md overflow-hidden border border-slate-300">
                                <video
                                  src={message.content}
                                  controls
                                  className="w-full"
                                />
                                <div className="bg-slate-800 px-2 py-1 text-xs text-slate-300">
                                  {message.file_name}
                                </div>
                              </div>
                            ) : (
                              <div className="max-w-sm bg-amber-50 dark:bg-slate-700 rounded-lg p-3 border border-amber-200 dark:border-slate-600">
                                <div className="flex items-start space-x-3">
                                  <div className="flex-shrink-0 mt-1">
                                    <svg
                                      xmlns="http://www.w3.org/2000/svg"
                                      className="h-5 w-5 text-amber-600 dark:text-amber-400"
                                      fill="none"
                                      viewBox="0 0 24 24"
                                      stroke="currentColor"
                                    >
                                      <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={2}
                                        d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                                      />
                                    </svg>
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                                      {message.file_name}
                                    </p>
                                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                                      Click to download
                                    </p>
                                  </div>
                                  <a
                                    href={message.content}
                                    download={message.file_name}
                                    className="flex-shrink-0 ml-2 px-3 py-1 bg-amber-600 hover:bg-amber-700 text-white text-xs font-medium rounded"
                                  >
                                    ↓
                                  </a>
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                  {message.is_tampered &&
                    message.modified_message &&
                    message.modified_message !== message.original_message && (
                      <div className="mt-2 pt-2 border-t border-red-300">
                        <p className="text-xs text-red-700 font-semibold mb-1">
                          Original:
                        </p>
                        <p className="text-xs text-red-700 italic">
                          {message.original_message}
                        </p>
                      </div>
                    )}
                </div>
                <p className="text-xs text-slate-400 mt-1 px-2">
                  {new Date(message.created_at).toLocaleTimeString()}
                </p>
                {isSent && (
                  <div className="px-2 mt-1">
                    <button
                      onClick={() => toggleDelete(message)}
                      className={`${
                        message.deleted ? "text-green-600" : "text-red-600"
                      } hover:text-opacity-90 text-xs flex items-center gap-1`}
                      title={
                        message.deleted ? "Restore message" : "Delete message"
                      }
                    >
                      <Trash className="w-3 h-3" />
                      <span>{message.deleted ? "Restore" : "Delete"}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
        <div ref={messagesEndRef} />
        {isUserScrolledUp && (
          <div className="absolute right-6 bottom-24 z-30">
            <button
              onClick={() => {
                scrollToBottom();
                setIsUserScrolledUp(false);
              }}
              className="bg-blue-600 text-white px-3 py-1.5 rounded-lg shadow-lg"
            >
              Jump to latest
            </button>
          </div>
        )}
      </div>

      <div className="bg-white border-t border-slate-200 p-2 sm:p-3 md:p-4">
        <div className="flex items-center space-x-1 sm:space-x-2 md:space-x-3">
          <input
            type="file"
            accept="image/*"
            ref={fileInputRef}
            onChange={handleFileChange}
            className="hidden"
          />
          <input
            type="file"
            accept="*/*"
            ref={genericFileInputRef}
            onChange={handleGenericFileChange}
            className="hidden"
          />

          <button
            onClick={onImageButtonClick}
            className="hidden md:flex items-center gap-2 px-2 md:px-3 py-1 md:py-2 bg-slate-50 rounded-lg hover:bg-slate-100 transition"
            title="Gallery/Send Image"
          >
            <ImageIcon className="w-4 md:w-5 h-4 md:h-5 text-slate-600" />
            <span className="text-xs md:text-sm text-slate-700">Image</span>
          </button>

          <button
            onClick={toggleVideoRecording}
            className={`hidden md:flex items-center gap-2 px-2 md:px-3 py-1 md:py-2 bg-slate-50 rounded-lg hover:bg-slate-100 transition ${
              isRecordingVideo ? "bg-red-100" : ""
            }`}
            title={isRecordingVideo ? "Stop Recording" : "Record Video"}
          >
            <Video className="w-4 md:w-5 h-4 md:h-5 text-slate-600" />
            <span className="text-xs md:text-sm text-slate-700">Video</span>
          </button>
          <button
            onClick={toggleAudioRecording}
            className={`hidden md:flex items-center gap-2 px-2 md:px-3 py-1 md:py-2 bg-slate-50 rounded-lg hover:bg-slate-100 transition ${
              isRecordingAudio ? "bg-red-100" : ""
            }`}
            title={isRecordingAudio ? "Stop Recording" : "Voice Note"}
          >
            <Mic className="w-4 md:w-5 h-4 md:h-5 text-slate-600" />
            <span className="text-xs md:text-sm text-slate-700">Voice</span>
          </button>
          <button
            onClick={onFileButtonClick}
            className="hidden md:flex items-center gap-2 px-2 md:px-3 py-1 md:py-2 bg-slate-50 rounded-lg hover:bg-slate-100 transition"
            title="Send File"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-4 w-4 md:h-5 md:w-5 text-slate-600"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M7 7v10a3 3 0 003 3h4a3 3 0 003-3V7m-8 0V5a2 2 0 012-2h2a2 2 0 012 2v2"
              />
            </svg>
            <span className="text-xs md:text-sm text-slate-700">Files</span>
          </button>

          <input
            type="text"
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            onKeyPress={(e) => e.key === "Enter" && sendMessage()}
            placeholder="Type a message..."
            className="flex-1 px-2 sm:px-3 md:px-4 py-1.5 sm:py-2 md:py-3 text-xs sm:text-sm md:text-base border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />

          <button
            onClick={sendMessage}
            disabled={!newMessage.trim()}
            className="bg-blue-600 text-white p-1.5 sm:p-2 md:p-3 rounded-lg hover:bg-blue-700 transition disabled:bg-slate-300 disabled:cursor-not-allowed flex-shrink-0"
          >
            <Send className="w-4 sm:w-5 md:w-6 h-4 sm:h-5 md:h-6" />
          </button>
        </div>
      </div>
    </div>
  );
}
