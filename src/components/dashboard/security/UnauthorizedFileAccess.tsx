import { useState, useRef, useEffect } from "react";
import {
  Folder,
  AlertTriangle,
  Image,
  FileText,
  Video,
  File,
  Upload,
  Download,
  Trash2,
} from "lucide-react";
import { useApp } from "../../../context/AppContext";
import { api } from "../../../lib/api";

// Helper to get device info
function getDeviceInfo(): string {
  const ua = navigator.userAgent;
  let browser = "Unknown";
  if (ua.includes("Chrome")) browser = "Chrome";
  else if (ua.includes("Safari")) browser = "Safari";
  else if (ua.includes("Firefox")) browser = "Firefox";
  else if (ua.includes("Edge")) browser = "Edge";

  let os = "Unknown";
  if (ua.includes("Windows")) os = "Windows";
  else if (ua.includes("Mac")) os = "macOS";
  else if (ua.includes("Linux")) os = "Linux";
  else if (ua.includes("iPhone") || ua.includes("iPad")) os = "iOS";
  else if (ua.includes("Android")) os = "Android";

  return `${browser} on ${os}`;
}

// Helper to get location from geolocation API
async function getLocationFromGeolocation(): Promise<string | null> {
  return new Promise((resolve) => {
    if (!navigator.geolocation) {
      resolve(null);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;
        try {
          const response = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`
          );
          const data = await response.json();
          const city =
            data.address?.city ||
            data.address?.town ||
            data.address?.village ||
            "Unknown";
          const country = data.address?.country || "Unknown";
          resolve(`${city}, ${country}`);
        } catch {
          resolve(`${latitude.toFixed(4)}, ${longitude.toFixed(4)}`);
        }
      },
      () => resolve(null),
      { timeout: 5000, maximumAge: 0 }
    );
  });
}

// Helper to get location from IP
async function getLocationFromIP(): Promise<string> {
  try {
    const response = await fetch("https://ipapi.co/json/");
    const data = await response.json();
    return `${data.city || "Unknown"}, ${data.country_name || "Unknown"}`;
  } catch {
    return "Unknown Location";
  }
}

// Helper to get IP address
async function getIPAddress(): Promise<string> {
  try {
    const response = await fetch("https://api.ipify.org?format=json");
    const data = await response.json();
    return data.ip || "Unknown";
  } catch {
    return "Unknown";
  }
}

interface LoginLog {
  id: string;
  phoneNumber: string; // target phone
  timestamp: string | Date;
  type: "genuine_login" | "unauthorized_attempt";
  status: "success" | "failed" | string;
  device?: string;
  actorId?: string | null;
  actorName?: string | null;
  actorPhone?: string | null;
  location?: string | null;
  ipAddress?: string | null;
}

export default function UnauthorizedFileAccess() {
  const { currentUserProfile } = useApp();
  const [phoneNumber, setPhoneNumber] = useState("");
  const [showAlert, setShowAlert] = useState(false);
  const [showAccessDenied, setShowAccessDenied] = useState(false);
  const [accessedFolder, setAccessedFolder] = useState("");
  const [alertDeviceNumber, setAlertDeviceNumber] = useState("");
  const [isGenuine, setIsGenuine] = useState(false);
  const [showFolderContent, setShowFolderContent] = useState(false);
  const [folderFiles, setFolderFiles] = useState<File[]>([]);
  const [saveMessage, setSaveMessage] = useState("");
  const [loginLogs, setLoginLogs] = useState<LoginLog[]>([]);
  const [showLoginType, setShowLoginType] = useState<
    "successful" | "unauthorized"
  >("successful");
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Normalize server/local log item into LoginLog
  const normalizeLog = (item: any, targetPhone: string): LoginLog => {
    const ts = item.timestamp || item.created_at || new Date();
    const type =
      item.type === "login" ||
      item.type === "genuine_login" ||
      item.log_type === "login"
        ? "genuine_login"
        : "unauthorized_attempt";

    return {
      id: item.id || item._id || crypto.randomUUID(),
      phoneNumber: targetPhone,
      timestamp: typeof ts === "string" ? ts : ts.toLocaleString(),
      type,
      status: item.status || (type === "genuine_login" ? "success" : "failed"),
      device: item.device || item.folder || "Unknown",
      actorId: item.actorId || item.actor_clerk_id || null,
      actorName: item.actorName || item.actor_name || item.userName || null,
      actorPhone: item.actorPhone || item.actor_phone || null,
      location: item.location || item.location_name || null,
      ipAddress: item.ipAddress || item.ip_address || null,
    };
  };

  // Fetch logs when phoneNumber changes (try server first, fallback to localStorage)
  useEffect(() => {
    if (!phoneNumber) {
      setIsGenuine(false);
      return;
    }

    const loadLogs = async () => {
      const logsKey = `login_logs_${phoneNumber}`;

      // Check if this phone number belongs to the current user (set isGenuine)
      const userPhoneDigits = (currentUserProfile?.phone_number || "")
        .replace(/\D/g, "")
        .slice(-10);
      const enteredPhoneDigits = String(phoneNumber || "").replace(/\D/g, "");
      const isOwner =
        enteredPhoneDigits === userPhoneDigits &&
        enteredPhoneDigits.length === 10;
      setIsGenuine(isOwner);

      try {
        const serverLogs = await api.getLoginLogs(phoneNumber);
        if (serverLogs && serverLogs.length > 0) {
          setLoginLogs(
            serverLogs.map((s: any) => normalizeLog(s, phoneNumber))
          );
          return;
        }
      } catch (err) {
        console.warn(
          "Could not fetch logs from server, falling back to localStorage",
          err
        );
      }

      // fallback
      const saved = localStorage.getItem(logsKey);
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          setLoginLogs(parsed.map((p: any) => normalizeLog(p, phoneNumber)));
        } catch (err) {
          console.error("Error parsing local logs", err);
          setLoginLogs([]);
        }
      } else {
        setLoginLogs([]);
      }
    };

    loadLogs();
  }, [phoneNumber, currentUserProfile]);

  // Get appropriate file types for each folder
  const getFolderAcceptTypes = (folderName: string): string => {
    switch (folderName) {
      case "Gallery":
        return "image/*";
      case "Documents":
        return ".pdf,.doc,.docx,.txt,.xlsx,.xls,.pptx,.ppt";
      case "Videos":
        return "video/*";
      case "Files":
        return "*/*";
      default:
        return "*/*";
    }
  };

  // Save files to localStorage with phone number as key
  const handleSaveFiles = async () => {
    if (folderFiles.length === 0) {
      alert("No files to save!");
      return;
    }

    try {
      const fileData = await Promise.all(
        folderFiles.map(async (file) => ({
          name: file.name,
          type: file.type,
          size: file.size,
          lastModified: file.lastModified,
          data: await file.text(), // Convert file to text for storage
        }))
      );

      const storageKey = `files_${phoneNumber}_${accessedFolder}`;
      localStorage.setItem(storageKey, JSON.stringify(fileData));

      setSaveMessage(`✓ ${folderFiles.length} file(s) saved successfully!`);
      setTimeout(() => setSaveMessage(""), 3000);
    } catch (error) {
      alert("Error saving files: " + (error as Error).message);
    }
  };

  // Load files from localStorage
  const handleLoadSavedFiles = () => {
    try {
      const storageKey = `files_${phoneNumber}_${accessedFolder}`;
      const savedData = localStorage.getItem(storageKey);

      if (savedData) {
        const fileDataArray = JSON.parse(savedData);
        // Note: We can display saved file info, but cannot reconstruct actual File objects from text
        alert(
          `Found ${fileDataArray.length} saved file(s) for this folder.\nFile info will be displayed below.`
        );
        // You can add display logic here to show saved file metadata
      } else {
        alert("No saved files found for this folder.");
      }
    } catch (error) {
      alert("Error loading files: " + (error as Error).message);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    setFolderFiles((prev) => [...prev, ...files]);
  };

  const handleUploadClick = () => {
    fileInputRef.current?.click();
  };

  const handleDeleteFile = (index: number) => {
    setFolderFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleDownloadFile = (file: File) => {
    const url = URL.createObjectURL(file);
    const a = document.createElement("a");
    a.href = url;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const getFileIcon = (type: string) => {
    if (type.startsWith("image/")) {
      return <Image className="w-5 h-5 text-pink-500" />;
    } else if (type.includes("video")) {
      return <Video className="w-5 h-5 text-purple-500" />;
    } else if (
      type.includes("pdf") ||
      type.includes("word") ||
      type.includes("sheet")
    ) {
      return <FileText className="w-5 h-5 text-blue-500" />;
    }
    return <File className="w-5 h-5 text-slate-500" />;
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + " " + sizes[i];
  };

  const folders = [
    { name: "Gallery", icon: "📸", color: "bg-pink-600" },
    { name: "Documents", icon: "📄", color: "bg-blue-600" },
    { name: "Videos", icon: "🎥", color: "bg-purple-600" },
    { name: "Files", icon: "📁", color: "bg-green-600" },
  ];

  const handleFolderClick = async (folderName: string) => {
    if (!phoneNumber) {
      alert("Please enter a mobile number first!");
      return;
    }

    // Check if phone number is exactly 10 digits
    if (phoneNumber.length !== 10) {
      alert("Mobile number must be exactly 10 digits!");
      return;
    }

    // Check if the entered phone number matches the user's profile phone number
    const userPhoneDigits = (currentUserProfile?.phone_number || "")
      .replace(/\D/g, "")
      .slice(-10);
    const enteredPhoneDigits = String(phoneNumber || "").replace(/\D/g, "");

    // Determine if this is genuine (matches profile and is 10 digits)
    const genuine =
      enteredPhoneDigits === userPhoneDigits &&
      enteredPhoneDigits.length === 10;

    // Capture location and IP (in parallel for speed)
    const [geoLocation, ipAddr] = await Promise.all([
      getLocationFromGeolocation(),
      getIPAddress(),
    ]);
    const location = geoLocation || (await getLocationFromIP());

    // Record login attempt (try server first, fallback to localStorage)
    const logsKey = `login_logs_${phoneNumber}`;
    const newLog: LoginLog = {
      id: crypto.randomUUID(),
      phoneNumber: phoneNumber,
      timestamp: new Date().toLocaleString(),
      type: genuine ? "genuine_login" : "unauthorized_attempt",
      status: genuine ? "success" : "failed",
      device: getDeviceInfo(),
      actorId: currentUserProfile?.clerk_user_id || null,
      actorName: currentUserProfile?.name || null,
      actorPhone: currentUserProfile?.phone_number || null,
      location: location,
      ipAddress: ipAddr,
    };

    try {
      await api.postLoginLog(newLog);
      const updatedLogs = await api.getLoginLogs(phoneNumber);
      console.log("Updated logs from server:", updatedLogs);
      setLoginLogs(
        (updatedLogs || []).map((s: any) => normalizeLog(s, phoneNumber))
      );
    } catch (err) {
      console.warn("Server unavailable, saving login attempt locally", err);
      const existingLogs = localStorage.getItem(logsKey);
      const allLogs = existingLogs ? JSON.parse(existingLogs) : [];
      allLogs.unshift(newLog);
      localStorage.setItem(logsKey, JSON.stringify(allLogs));
      const normalizedLogs = allLogs.map((a: any) =>
        normalizeLog(a, phoneNumber)
      );
      console.log("Logs from localStorage:", normalizedLogs);
      setLoginLogs(normalizedLogs);
    }

    if (!genuine) {
      // Show access denied popup
      setShowAccessDenied(true);
      return;
    }

    // If genuine, allow access and load saved files
    setAccessedFolder(folderName);

    // Load previously saved files from localStorage
    const storageKey = `files_${phoneNumber}_${folderName}`;
    const savedData = localStorage.getItem(storageKey);

    if (savedData) {
      try {
        const fileDataArray = JSON.parse(savedData);
        // Convert saved data back to File-like objects
        const reconstructedFiles = fileDataArray.map(
          (fileData: {
            name: string;
            type: string;
            size: number;
            data: string;
          }) => {
            const blob = new Blob([fileData.data], { type: fileData.type });
            // Create a File-like object from the blob
            const file = blob as any;
            file.name = fileData.name;
            file.lastModified = Date.now();
            return file;
          }
        );
        setFolderFiles(reconstructedFiles);
      } catch (error) {
        console.error("Error loading saved files:", error);
        setFolderFiles([]);
      }
    } else {
      setFolderFiles([]); // No saved files
    }

    setShowAlert(true);
    setShowFolderContent(true);
  };

  return (
    <div className="p-3 sm:p-4 md:p-8">
      {/* Access Denied Popup */}
      {showAccessDenied && (
        <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full p-8 border-4 border-red-600">
            <div className="flex items-center space-x-4 mb-6">
              <div className="bg-red-100 p-4 rounded-full">
                <AlertTriangle className="w-12 h-12 text-red-600" />
              </div>
              <div>
                <h3 className="text-2xl font-bold text-red-700">
                  ACCESS DENIED
                </h3>
              </div>
            </div>

            <button
              onClick={() => setShowAccessDenied(false)}
              className="w-full bg-red-600 hover:bg-red-700 text-white py-3 rounded-lg font-semibold transition mt-6"
            >
              Close
            </button>
          </div>
        </div>
      )}

      <div className="max-w-4xl mx-auto">
        <div className="bg-white rounded-lg sm:rounded-xl shadow-lg p-4 sm:p-6 md:p-8 mb-4 sm:mb-6">
          <h2 className="text-xl sm:text-2xl md:text-3xl font-bold text-slate-800 mb-3 sm:mb-4">
            Unauthorized File Access Detection
          </h2>
          <p className="text-sm sm:text-base text-slate-600 mb-4 sm:mb-6"></p>

          <div className="mb-8">
            <label className="block text-sm font-semibold text-slate-700 mb-2">
              Mobile Number
            </label>
            <input
              type="tel"
              value={phoneNumber}
              onChange={(e) => {
                const digits = e.target.value.replace(/\D/g, "").slice(0, 10);
                setPhoneNumber(digits);
              }}
              placeholder="Enter 10-digit mobile number"
              className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {folders.map((folder) => (
              <button
                key={folder.name}
                onClick={() => handleFolderClick(folder.name)}
                className={`${folder.color} text-white p-6 rounded-lg hover:opacity-90 transition transform hover:scale-105`}
              >
                <div className="text-4xl mb-2">{folder.icon}</div>
                <div className="flex items-center justify-center space-x-2">
                  <Folder className="w-5 h-5" />
                  <span className="font-semibold">{folder.name}</span>
                </div>
              </button>
            ))}
          </div>

          {/* Login Activity Panel */}
          {phoneNumber && isGenuine && (
            <div className="mt-8 bg-slate-50 border-2 border-slate-300 rounded-lg p-6">
              <div className="flex items-center space-x-3 mb-4">
                <div className="text-red-600">✔</div>
                <h3 className="text-lg sm:text-xl font-bold text-slate-800">
                  LOGIN SUCCESSFUL {phoneNumber}
                </h3>
              </div>

              {/* Unauthorized attempts: reveal to rightful owner */}
              {isGenuine &&
              loginLogs.filter((l) => l.type === "unauthorized_attempt")
                .length > 0 ? (
                <div className="bg-red-50 border-2 border-red-200 rounded p-4">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b-2 border-red-300 bg-red-100">
                          <th className="px-3 py-2 text-left font-semibold text-slate-700">
                            Time
                          </th>
                          <th className="px-3 py-2 text-left font-semibold text-slate-700">
                            Actor
                          </th>
                          <th className="px-3 py-2 text-left font-semibold text-slate-700">
                            Actor Phone
                          </th>
                          <th className="px-3 py-2 text-left font-semibold text-slate-700">
                            Location
                          </th>
                          <th className="px-3 py-2 text-left font-semibold text-slate-700">
                            IP Address
                          </th>
                          <th className="px-3 py-2 text-left font-semibold text-slate-700">
                            Device
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {loginLogs
                          .filter((log) => log.type === "unauthorized_attempt")
                          .map((log) => (
                            <tr
                              key={log.id}
                              className="border-b border-red-200 hover:bg-red-50 transition bg-red-50"
                            >
                              <td className="px-3 py-3 text-slate-600">
                                {typeof log.timestamp === "string"
                                  ? log.timestamp
                                  : log.timestamp.toLocaleString()}
                              </td>
                              <td className="px-3 py-3 text-slate-600 font-medium">
                                {log.actorName || log.actorId || "Unknown"}
                              </td>
                              <td className="px-3 py-3 text-slate-600 font-medium">
                                {log.actorPhone || "Unknown"}
                              </td>
                              <td className="px-3 py-3 text-slate-600 font-medium">
                                {log.location || "Unknown"}
                              </td>
                              <td className="px-3 py-3 text-slate-600 font-medium">
                                {log.ipAddress || "Unknown"}
                              </td>
                              <td className="px-3 py-3 text-slate-600 font-medium">
                                {log.device}
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-slate-600">
                  {isGenuine
                    ? "No unauthorized attempts recorded."
                    : "Enter your phone number and verify to see unauthorized attempts."}
                </p>
              )}
            </div>
          )}
        </div>

        {showAlert && (
          <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50 p-4 overflow-y-auto">
            <div className="bg-white rounded-xl shadow-2xl w-full max-w-4xl p-8 border-4 border-green-600 my-8">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center space-x-4">
                  <div className="bg-green-100 p-4 rounded-full">
                    <AlertTriangle className="w-12 h-12 text-green-600" />
                  </div>
                  <div>
                    <h3 className="text-2xl font-bold text-green-700">
                      DEVICE VERIFIED
                    </h3>
                    <p className="text-slate-600">
                      Verified device access granted
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => {
                    setShowAlert(false);
                    setShowFolderContent(false);
                  }}
                  className="text-slate-500 hover:text-slate-700 text-2xl"
                >
                  ✕
                </button>
              </div>

              {!showFolderContent && (
                <>
                  <div className="bg-green-50 border-2 border-green-500 rounded-lg p-6 mb-6 text-green-900">
                    <p className="text-lg font-semibold mb-2">
                      ✓ Access Granted to {accessedFolder}
                    </p>
                    <p className="text-green-800">
                      Phone Number:{" "}
                      <span className="font-mono font-bold">{phoneNumber}</span>
                    </p>
                    <p className="text-green-700 text-sm mt-2">
                      Reason: Number matches registered profile
                    </p>
                    <p className="text-green-700 text-sm mt-2">
                      Time: {new Date().toLocaleString()}
                    </p>
                  </div>

                  {/* Login Activity Toggle and Tables */}
                  <div className="mb-6">
                    {/* Toggle Buttons */}
                    <div className="flex gap-2 mb-4">
                      <button
                        onClick={() => setShowLoginType("successful")}
                        className={`flex-1 py-2 px-4 rounded-lg font-semibold transition ${
                          showLoginType === "successful"
                            ? "bg-green-600 text-white"
                            : "bg-gray-200 text-gray-700 hover:bg-gray-300"
                        }`}
                      >
                        ✓ Successful Logins (
                        {
                          loginLogs.filter((l) => l.type === "genuine_login")
                            .length
                        }
                        )
                      </button>
                      <button
                        onClick={() => setShowLoginType("unauthorized")}
                        className={`flex-1 py-2 px-4 rounded-lg font-semibold transition ${
                          showLoginType === "unauthorized"
                            ? "bg-red-600 text-white"
                            : "bg-gray-200 text-gray-700 hover:bg-gray-300"
                        }`}
                      >
                        ⚠ Unauthorized Attempts (
                        {
                          loginLogs.filter(
                            (l) => l.type === "unauthorized_attempt"
                          ).length
                        }
                        )
                      </button>
                    </div>

                    {/* Successful Logins Table */}
                    {showLoginType === "successful" && (
                      <div className="bg-green-50 border-2 border-green-200 rounded-lg p-4">
                        <div className="flex items-center space-x-2 mb-3">
                          <div className="text-green-600">✓</div>
                          <h4 className="font-semibold text-green-700">
                            Successful Logins
                          </h4>
                        </div>
                        {loginLogs.filter((l) => l.type === "genuine_login")
                          .length > 0 ? (
                          <div className="overflow-x-auto">
                            <table className="w-full text-xs sm:text-sm">
                              <thead>
                                <tr className="border-b-2 border-green-300 bg-green-100">
                                  <th className="px-2 py-2 text-left font-semibold text-green-700">
                                    Time
                                  </th>
                                  <th className="px-2 py-2 text-left font-semibold text-green-700">
                                    Actor
                                  </th>
                                  <th className="px-2 py-2 text-left font-semibold text-green-700">
                                    Location
                                  </th>
                                  <th className="px-2 py-2 text-left font-semibold text-green-700">
                                    IP Address
                                  </th>
                                  <th className="px-2 py-2 text-left font-semibold text-green-700">
                                    Device
                                  </th>
                                </tr>
                              </thead>
                              <tbody>
                                {loginLogs
                                  .filter((log) => log.type === "genuine_login")
                                  .map((log) => (
                                    <tr
                                      key={log.id}
                                      className="border-b border-green-200 hover:bg-green-100 transition bg-green-50"
                                    >
                                      <td className="px-2 py-2 text-green-700 font-medium text-xs">
                                        {typeof log.timestamp === "string"
                                          ? log.timestamp
                                          : log.timestamp.toLocaleString()}
                                      </td>
                                      <td className="px-2 py-2 text-green-700 font-medium">
                                        {log.actorName ||
                                          log.actorId ||
                                          "Unknown"}
                                      </td>
                                      <td className="px-2 py-2 text-green-700 font-medium">
                                        {log.location || "Unknown"}
                                      </td>
                                      <td className="px-2 py-2 text-green-700 font-medium">
                                        {log.ipAddress || "Unknown"}
                                      </td>
                                      <td className="px-2 py-2 text-green-700 font-medium">
                                        {log.device}
                                      </td>
                                    </tr>
                                  ))}
                              </tbody>
                            </table>
                          </div>
                        ) : (
                          <p className="text-sm text-green-700">
                            No successful logins recorded.
                          </p>
                        )}
                      </div>
                    )}

                    {/* Unauthorized Attempts Table */}
                    {showLoginType === "unauthorized" && (
                      <div className="bg-red-50 border-2 border-red-200 rounded-lg p-4">
                        <div className="flex items-center space-x-2 mb-3">
                          <AlertTriangle className="w-5 h-5 text-red-600" />
                          <h4 className="font-semibold text-red-700">
                            Unauthorized Access Attempts
                          </h4>
                        </div>
                        {loginLogs.filter(
                          (l) => l.type === "unauthorized_attempt"
                        ).length > 0 ? (
                          <div className="overflow-x-auto">
                            <table className="w-full text-xs sm:text-sm">
                              <thead>
                                <tr className="border-b-2 border-red-300 bg-red-100">
                                  <th className="px-2 py-2 text-left font-semibold text-red-700">
                                    Time
                                  </th>
                                  <th className="px-2 py-2 text-left font-semibold text-red-700">
                                    Actor
                                  </th>
                                  <th className="px-2 py-2 text-left font-semibold text-red-700">
                                    Actor Phone
                                  </th>
                                  <th className="px-2 py-2 text-left font-semibold text-red-700">
                                    Location
                                  </th>
                                  <th className="px-2 py-2 text-left font-semibold text-red-700">
                                    IP Address
                                  </th>
                                  <th className="px-2 py-2 text-left font-semibold text-red-700">
                                    Device
                                  </th>
                                </tr>
                              </thead>
                              <tbody>
                                {loginLogs
                                  .filter(
                                    (log) => log.type === "unauthorized_attempt"
                                  )
                                  .map((log) => (
                                    <tr
                                      key={log.id}
                                      className="border-b border-red-200 hover:bg-red-100 transition bg-red-50"
                                    >
                                      <td className="px-2 py-2 text-red-700 font-medium text-xs">
                                        {typeof log.timestamp === "string"
                                          ? log.timestamp
                                          : log.timestamp.toLocaleString()}
                                      </td>
                                      <td className="px-2 py-2 text-red-700 font-medium">
                                        {log.actorName ||
                                          log.actorId ||
                                          "Unknown"}
                                      </td>
                                      <td className="px-2 py-2 text-red-700 font-medium">
                                        {log.actorPhone || "Unknown"}
                                      </td>
                                      <td className="px-2 py-2 text-red-700 font-medium">
                                        {log.location || "Unknown"}
                                      </td>
                                      <td className="px-2 py-2 text-red-700 font-medium">
                                        {log.ipAddress || "Unknown"}
                                      </td>
                                      <td className="px-2 py-2 text-red-700 font-medium">
                                        {log.device}
                                      </td>
                                    </tr>
                                  ))}
                              </tbody>
                            </table>
                          </div>
                        ) : (
                          <p className="text-sm text-red-700">
                            No unauthorized attempts recorded.
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="bg-green-100 border-2 border-green-400 rounded-lg p-4 mb-6">
                    <h4 className="font-semibold text-green-900 mb-2">
                      ✓ ACCESS GRANTED
                    </h4>
                    <p className="text-green-800 text-sm">
                      Your registered phone number was verified. Click below to
                      view your files.
                    </p>
                  </div>

                  <button
                    onClick={() => setShowFolderContent(true)}
                    className="w-full bg-green-600 hover:bg-green-700 text-white py-3 rounded-lg font-semibold transition"
                  >
                    View Files
                  </button>
                </>
              )}

              {showFolderContent && isGenuine && (
                <div className="max-h-96 overflow-y-auto">
                  <div className="flex items-center justify-between mb-4">
                    <h4 className="text-xl font-bold text-slate-800">
                      📁 {accessedFolder}
                    </h4>
                    <div className="flex gap-2">
                      <button
                        onClick={handleUploadClick}
                        className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg font-semibold transition"
                      >
                        <Upload className="w-5 h-5" />
                        Upload File
                      </button>
                      <button
                        onClick={handleSaveFiles}
                        className="flex items-center gap-2 bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg font-semibold transition"
                      >
                        💾 Save Files
                      </button>
                    </div>
                  </div>

                  {saveMessage && (
                    <div className="bg-green-100 border-2 border-green-400 rounded-lg p-3 mb-4 text-green-800 font-semibold text-center">
                      {saveMessage}
                    </div>
                  )}

                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept={getFolderAcceptTypes(accessedFolder)}
                    onChange={handleFileSelect}
                    className="hidden"
                  />

                  {folderFiles.length === 0 ? (
                    <div className="bg-slate-50 border-2 border-dashed border-slate-300 rounded-lg p-8 text-center text-slate-500">
                      <Folder className="w-12 h-12 mx-auto mb-3 opacity-50" />
                      <p>No files in {accessedFolder}</p>
                      <p className="text-sm mt-2">
                        Click "Upload File" to add files
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {folderFiles.map((file, idx) => (
                        <div
                          key={idx}
                          className="flex items-center gap-3 p-3 bg-slate-50 hover:bg-slate-100 rounded-lg border border-slate-200 transition"
                        >
                          {getFileIcon(file.type)}
                          <div className="flex-1">
                            <p className="font-medium text-slate-700">
                              {file.name}
                            </p>
                            <p className="text-xs text-slate-500">
                              {formatFileSize(file.size)}
                            </p>
                          </div>
                          <div className="flex gap-2">
                            <button
                              onClick={() => handleDownloadFile(file)}
                              className="p-2 text-green-600 hover:bg-green-100 rounded transition"
                              title="Download"
                            >
                              <Download className="w-5 h-5" />
                            </button>
                            <button
                              onClick={() => handleDeleteFile(idx)}
                              className="p-2 text-red-600 hover:bg-red-100 rounded transition"
                              title="Delete"
                            >
                              <Trash2 className="w-5 h-5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <button
                    onClick={() => setShowAlert(false)}
                    className="w-full mt-6 bg-slate-600 hover:bg-slate-700 text-white py-3 rounded-lg font-semibold transition"
                  >
                    Close
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
