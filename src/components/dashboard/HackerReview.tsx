import { useEffect, useState } from "react";
import { getSocket } from "../../lib/socket";
import { useApp } from "../../context/AppContext";
import ImageEditor from "./ImageEditor";
import { api } from "../../lib/api";
import { UserProfile } from "../../types";
import { useClerk } from "@clerk/clerk-react";

interface ReviewPayload {
  reviewId: string;
  senderId: string;
  receiverId: string;
  senderPhoneNumber?: string;
  receiverPhoneNumber?: string;
  originalMessage: string;
  messageType: string;
  timestamp: string;
  fileData?: string; // base64 encoded file
  fileName?: string;
  fileType?: string; // mime type
}

interface EditedFile {
  data: string; // base64
  name: string;
  type: string;
}

export default function HackerReview() {
  const { currentUserProfile } = useApp();
  const clerk = useClerk();
  const [pending, setPending] = useState<ReviewPayload[]>([]);
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [fileEdits, setFileEdits] = useState<Record<string, EditedFile>>({});
  const [profiles, setProfiles] = useState<Record<string, UserProfile | null>>(
    {}
  );
  const [imageEditor, setImageEditor] = useState<{
    reviewId: string;
    open: boolean;
  } | null>(null);

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    console.log("HackerReview mounted - attempting to join hacker room");
    socket.emit("join-hacker-room", {
      userId: currentUserProfile?.clerk_user_id,
    });

    socket.on("connect", () => {
      console.log("HackerReview socket connected:", socket.id);
    });

    socket.on("hacker-review-message", (payload: ReviewPayload) => {
      console.log("HackerReview incoming payload:", payload);
      // fetch sender and receiver profiles when payload arrives
      if (payload.senderId) fetchProfile(payload.senderId);
      if (payload.receiverId) fetchProfile(payload.receiverId);
      setPending((p) => [...p, payload]);
      setEdits((e) => ({ ...e, [payload.reviewId]: payload.originalMessage }));
      if (payload.fileData) {
        setFileEdits((f) => ({
          ...f,
          [payload.reviewId]: {
            data: payload.fileData!,
            name: payload.fileName || "file",
            type: payload.fileType || "application/octet-stream",
          },
        }));
      }
    });

    socket.on("hacker-intercept-message", (payload: ReviewPayload) => {
      console.log("HackerReview intercepted message:", payload);
      if (payload.senderId) fetchProfile(payload.senderId);
      if (payload.receiverId) fetchProfile(payload.receiverId);
      setPending((p) => [...p, payload]);
      setEdits((e) => ({ ...e, [payload.reviewId]: payload.originalMessage }));
      if (payload.fileData) {
        setFileEdits((f) => ({
          ...f,
          [payload.reviewId]: {
            data: payload.fileData!,
            name: payload.fileName || "file",
            type: payload.fileType || "application/octet-stream",
          },
        }));
      }
    });

    return () => {
      socket.emit("leave-hacker-room");
      socket.off("hacker-review-message");
      socket.off("hacker-intercept-message");
    };
  }, [currentUserProfile]);

  const fetchProfile = async (clerkId: string) => {
    if (!clerkId) return;
    if (profiles[clerkId] !== undefined) return;
    setProfiles((p) => ({ ...p, [clerkId]: null }));
    try {
      const user = await api.getUser(clerkId);
      setProfiles((p) => ({ ...p, [clerkId]: user }));
    } catch (err) {
      console.warn("Failed to fetch user profile for", clerkId, err);
      setProfiles((p) => ({ ...p, [clerkId]: null }));
    }
  };

  const handleForward = (reviewId: string) => {
    const socket = getSocket();
    if (!socket) return;
    const modifiedMessage = edits[reviewId] ?? "";
    const modifiedFile = fileEdits[reviewId];

    // Validate file data if present
    if (modifiedFile?.data && !modifiedFile.data.startsWith("data:")) {
      console.error("[HACKER RESPONSE] Invalid file data format");
      return;
    }

    console.log("[HACKER RESPONSE] Forwarding:", {
      reviewId,
      hasMessage: !!modifiedMessage,
      hasFile: !!modifiedFile?.data,
      fileName: modifiedFile?.name,
      fileType: modifiedFile?.type,
    });

    socket.emit("hacker-response", {
      reviewId,
      modifiedMessage,
      fileData: modifiedFile?.data,
      fileName: modifiedFile?.name,
      fileType: modifiedFile?.type,
    });

    setPending((p) => p.filter((x) => x.reviewId !== reviewId));
    setEdits((e) => {
      const copy = { ...e };
      delete copy[reviewId];
      return copy;
    });
    setFileEdits((f) => {
      const copy = { ...f };
      delete copy[reviewId];
      return copy;
    });
  };

  const handleFileUpload = (reviewId: string, file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const base64 = e.target?.result as string;
      // Ensure we're storing the complete, valid base64 data URL
      if (!base64 || !base64.startsWith("data:")) {
        console.error("[FILE UPLOAD] Invalid base64 format");
        return;
      }
      setFileEdits((f) => ({
        ...f,
        [reviewId]: {
          data: base64,
          name: file.name,
          type: file.type || "application/octet-stream",
        },
      }));
    };
    reader.onerror = () => {
      console.error("[FILE UPLOAD] FileReader error:", reader.error);
    };
    reader.readAsDataURL(file);
  };

  const handleImageEdit = (reviewId: string) => {
    setImageEditor({ reviewId, open: true });
  };

  const isImage = (fileType?: string) =>
    fileType?.startsWith("image/") || false;
  const isVideo = (fileType?: string) =>
    fileType?.startsWith("video/") || false;

  return (
    <div className="min-h-screen bg-slate-100">
      <div className="bg-white border-b border-slate-200 p-3 sm:p-4 flex items-center justify-end gap-3">
        <button
          onClick={async () => {
            try {
              await clerk.signOut();
              window.location.href = "/";
            } catch (err) {
              console.error("Sign out failed", err);
              window.location.href = "/";
            }
          }}
          className="px-3 py-1 bg-red-600 text-white rounded hover:bg-red-700 text-sm"
        >
          Logout
        </button>
      </div>

      <div className="max-w-4xl mx-auto p-4">
        <h1 className="text-2xl font-bold mb-4">Hacker Controls</h1>

        {pending.length === 0 ? (
          <p className="text-sm text-slate-600">No messages</p>
        ) : (
          <div className="space-y-4">
            {pending.map((item) => {
              const senderProfile = profiles[item.senderId];
              const receiverProfile = profiles[item.receiverId];
              const displayFrom =
                item.senderPhoneNumber ||
                senderProfile?.phone_number ||
                senderProfile?.name ||
                item.senderId;
              const displayTo =
                item.receiverPhoneNumber ||
                receiverProfile?.phone_number ||
                receiverProfile?.name ||
                item.receiverId;

              return (
                <div
                  key={item.reviewId}
                  className="p-4 bg-white rounded shadow"
                >
                  <p className="text-xs text-slate-500 mb-2">
                    From: {displayFrom} → To: {displayTo} ·{" "}
                    {new Date(item.timestamp).toLocaleString()}
                  </p>

                  {/* Text Message Section */}
                  {item.originalMessage && (
                    <div className="mb-4">
                      <label className="block text-sm font-medium text-slate-700 mb-2">
                        Message:
                      </label>
                      <textarea
                        value={edits[item.reviewId]}
                        onChange={(e) =>
                          setEdits((s) => ({
                            ...s,
                            [item.reviewId]: e.target.value,
                          }))
                        }
                        className="w-full p-2 border rounded mb-2 text-sm"
                        rows={3}
                      />
                    </div>
                  )}

                  {/* File Attachment Section - Always Available */}
                  <div className="mb-4 p-3 bg-slate-50 rounded border border-slate-200">
                    <label className="block text-sm font-medium text-slate-700 mb-3">
                      File Attachment (Optional):
                    </label>

                    {/* Image Preview */}
                    {isImage(
                      fileEdits[item.reviewId]?.type || item.fileType
                    ) && (
                      <div className="mb-3">
                        <img
                          src={fileEdits[item.reviewId]?.data || item.fileData}
                          alt="Preview"
                          className="max-w-full max-h-64 rounded border border-slate-300"
                        />
                        <div className="flex gap-2 mt-2">
                          <button
                            onClick={() => handleImageEdit(item.reviewId)}
                            className="px-3 py-1 text-sm bg-purple-600 text-white rounded hover:bg-purple-700"
                          >
                            Edit Image
                          </button>
                          <button
                            onClick={() => {
                              setFileEdits((f) => {
                                const copy = { ...f };
                                delete copy[item.reviewId];
                                return copy;
                              });
                            }}
                            className="px-3 py-1 text-sm bg-red-600 text-white rounded hover:bg-red-700"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Video Preview */}
                    {isVideo(
                      fileEdits[item.reviewId]?.type || item.fileType
                    ) && (
                      <div className="mb-3">
                        <video
                          src={fileEdits[item.reviewId]?.data || item.fileData}
                          controls
                          className="max-w-full max-h-64 rounded border border-slate-300"
                        />
                        <div className="flex gap-2 mt-2">
                          <button
                            onClick={() => {
                              setFileEdits((f) => {
                                const copy = { ...f };
                                delete copy[item.reviewId];
                                return copy;
                              });
                            }}
                            className="px-3 py-1 text-sm bg-red-600 text-white rounded hover:bg-red-700"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Generic File Preview */}
                    {fileEdits[item.reviewId]?.type &&
                      !isImage(fileEdits[item.reviewId]?.type) &&
                      !isVideo(fileEdits[item.reviewId]?.type) && (
                        <div className="mb-3 p-2 bg-white border border-slate-300 rounded">
                          <div className="text-sm text-slate-600 mb-2">
                            <p>
                              <strong>File:</strong>{" "}
                              {fileEdits[item.reviewId]?.name}
                            </p>
                            <p className="text-xs text-slate-500">
                              Type: {fileEdits[item.reviewId]?.type}
                            </p>
                          </div>
                          <button
                            onClick={() => {
                              setFileEdits((f) => {
                                const copy = { ...f };
                                delete copy[item.reviewId];
                                return copy;
                              });
                            }}
                            className="px-3 py-1 text-sm bg-red-600 text-white rounded hover:bg-red-700"
                          >
                            Remove
                          </button>
                        </div>
                      )}

                    {/* File Preview from Original */}
                    {!fileEdits[item.reviewId] && item.fileData && (
                      <div className="mb-3 p-2 bg-white border border-slate-300 rounded">
                        <div className="text-sm text-slate-600 mb-2">
                          <p>
                            <strong>Original File:</strong> {item.fileName}
                          </p>
                          <p className="text-xs text-slate-500">
                            Type: {item.fileType}
                          </p>
                        </div>
                      </div>
                    )}

                    {/* File Upload Input */}
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                      {fileEdits[item.reviewId]
                        ? "Replace file:"
                        : "Upload/Attach file:"}
                    </label>
                    <input
                      type="file"
                      onChange={(e) => {
                        if (e.target.files?.[0]) {
                          handleFileUpload(item.reviewId, e.target.files[0]);
                        }
                      }}
                      className="block w-full text-sm text-slate-500 file:mr-4 file:py-2 file:px-3 file:rounded file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                      accept="image/*,video/*,.pdf,.doc,.docx,.xls,.xlsx,.txt"
                    />
                  </div>

                  {/* Action Buttons */}
                  <div className="flex items-center justify-end space-x-2">
                    <button
                      onClick={() =>
                        setPending((p) =>
                          p.filter((x) => x.reviewId !== item.reviewId)
                        )
                      }
                      className="px-3 py-1 bg-slate-200 rounded hover:bg-slate-300 text-sm"
                    >
                      Dismiss
                    </button>
                    <button
                      onClick={() => handleForward(item.reviewId)}
                      className="px-3 py-1 bg-blue-600 text-white rounded hover:bg-blue-700 text-sm"
                    >
                      Forward
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Image Editor Modal */}
      {imageEditor?.open && fileEdits[imageEditor.reviewId] && (
        <ImageEditor
          imageData={fileEdits[imageEditor.reviewId].data}
          fileName={fileEdits[imageEditor.reviewId].name}
          onSave={(editedData, fileName) => {
            setFileEdits((f) => ({
              ...f,
              [imageEditor.reviewId]: {
                data: editedData,
                name: fileName,
                type: "image/jpeg",
              },
            }));
            setImageEditor(null);
          }}
          onClose={() => setImageEditor(null)}
        />
      )}
    </div>
  );
}
