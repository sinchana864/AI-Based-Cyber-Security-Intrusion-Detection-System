import { useState } from "react";
import {
  AlertTriangle,
  MapPin,
  Clock,
  Globe,
  LogOut,
  Lock,
  AlertCircle,
  CheckCircle,
  TrendingUp,
} from "lucide-react";
import { api } from "../../../lib/api";

interface LoginLog {
  id: string;
  timestamp: string;
  location: string;
  ipAddress: string;
  device: string;
  status: "normal" | "suspicious" | "flagged";
  type?: string;
  userName?: string;
  photoUrl?: string;
  email?: string;
  event_type?:
    | "login"
    | "logout"
    | "suspicious_login"
    | "session_start"
    | "session_end";
  actorName?: string;
  actorId?: string;
  actorPhone?: string;
}

interface HackerActivity {
  id: string;
  timestamp: string;
  activity_type: string;
  modified_by: string;
  description: string;
  severity: "low" | "medium" | "high" | "critical";
  chat_modification?: {
    message_id: string;
    original_message: string;
    modified_message: string;
    similarity_score: number;
    modification_time: string;
  };
}

interface LoginSecurityStatus {
  is_currently_logged_in: boolean;
  last_login_time: string;
  last_logout_time?: string;
  current_session_duration_minutes?: number;
  suspicious_activity_count: number;
  security_level: "secure" | "warning" | "critical";
  risk_factors: string[];
}

export default function SuspiciousLogins() {
  const [phoneNumber, setPhoneNumber] = useState("");
  const [showLogs, setShowLogs] = useState(false);
  const [loading, setLoading] = useState(false);
  const [logs, setLogs] = useState<LoginLog[] | null>(null);
  const [realTimeInfo, setRealTimeInfo] = useState<any>(null);
  const [hackerActivities, setHackerActivities] = useState<HackerActivity[]>(
    []
  );
  const [securityStatus, setSecurityStatus] =
    useState<LoginSecurityStatus | null>(null);

  const handleAnalyze = async () => {
    const digits = String(phoneNumber || "").replace(/\D/g, "");
    if (digits.length !== 10) {
      alert("Please enter a valid 10-digit mobile number!");
      return;
    }

    setLoading(true);
    try {
      // Fetch all data in parallel
      const [loginLogs, hackerActs, secStatus] = await Promise.all([
        api.getLoginLogs(digits),
        api.getHackerActivities(digits),
        api.getLoginSecurityStatus(digits),
      ]);

      // Fetch real-time location information
      let realTimeData = null;
      try {
        // Try to get real-time location data from the most recent login
        if (loginLogs && loginLogs.length > 0) {
          realTimeData = {
            currentLocation: loginLogs[0].location,
            currentTime: new Date().toLocaleTimeString("en-US", {
              hour: "2-digit",
              minute: "2-digit",
              second: "2-digit",
              hour12: true,
            }),
            timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
            ipAddress: loginLogs[0].ipAddress,
            device: loginLogs[0].device,
            lastLoginTime: loginLogs[0].timestamp,
          };
        }
      } catch (err) {
        console.warn("Failed to fetch real-time info:", err);
      }

      if (loginLogs && loginLogs.length > 0) {
        setLogs(loginLogs);
        setRealTimeInfo(realTimeData);
        setHackerActivities(hackerActs || []);
        setSecurityStatus(secStatus);
        setShowLogs(true);
      } else {
        // no login logs for this number
        setLogs(null);
        setRealTimeInfo(null);
        setHackerActivities([]);
        setSecurityStatus(secStatus);
        setShowLogs(true);
      }
    } catch (err) {
      console.error("Error fetching login logs:", err);
      // Fallback to no logs found
      setLogs(null);
      setRealTimeInfo(null);
      setHackerActivities([]);
      setShowLogs(true);
    } finally {
      setLoading(false);
    }
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case "critical":
        return "bg-red-100 text-red-800 border-red-300";
      case "high":
        return "bg-orange-100 text-orange-800 border-orange-300";
      case "medium":
        return "bg-yellow-100 text-yellow-800 border-yellow-300";
      case "low":
        return "bg-blue-100 text-blue-800 border-blue-300";
      default:
        return "bg-gray-100 text-gray-800 border-gray-300";
    }
  };

  return (
    <div className="p-3 sm:p-4 md:p-8">
      <div className="max-w-7xl mx-auto">
        <div className="bg-white rounded-lg sm:rounded-xl shadow-lg p-4 sm:p-6 md:p-8 mb-4 sm:mb-6">
          <h2 className="text-xl sm:text-2xl md:text-3xl font-bold text-slate-800 mb-3 sm:mb-4">
            Suspicious Login Detection
          </h2>
          <p className="text-sm sm:text-base text-slate-600 mb-4 sm:mb-6">
            Monitor login activities and identify suspicious access patterns
            based on location, device, and timing anomalies.
          </p>

          <div className="flex flex-col sm:flex-row gap-2 sm:space-x-4">
            <input
              type="tel"
              value={phoneNumber}
              onChange={(e) => {
                const digits = e.target.value.replace(/\D/g, "").slice(0, 10);
                setPhoneNumber(digits);
              }}
              placeholder="Enter Mobile Number"
              disabled={loading}
              className="flex-1 px-3 sm:px-4 py-2 sm:py-3 text-sm sm:text-base border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-slate-100"
            />
            <button
              onClick={handleAnalyze}
              disabled={loading}
              className="bg-blue-600 text-white px-4 sm:px-6 md:px-8 py-2 sm:py-3 text-sm sm:text-base rounded-lg font-semibold hover:bg-blue-700 transition disabled:bg-slate-400 disabled:cursor-not-allowed"
            >
              {loading ? "Analyzing..." : "Analyze Login History"}
            </button>
          </div>
        </div>

        {showLogs && (
          <>
            {/* Security Status Card */}
            {securityStatus && (
              <div
                className={`rounded-xl shadow-lg p-6 mb-6 ${
                  securityStatus.security_level === "critical"
                    ? "bg-red-50 border-2 border-red-300"
                    : securityStatus.security_level === "warning"
                    ? "bg-yellow-50 border-2 border-yellow-300"
                    : "bg-green-50 border-2 border-green-300"
                }`}
              >
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center space-x-3">
                    {securityStatus.security_level === "critical" ? (
                      <AlertTriangle className="w-8 h-8 text-red-600" />
                    ) : securityStatus.security_level === "warning" ? (
                      <AlertCircle className="w-8 h-8 text-yellow-600" />
                    ) : (
                      <CheckCircle className="w-8 h-8 text-green-600" />
                    )}
                    <h3
                      className={`text-2xl font-bold ${
                        securityStatus.security_level === "critical"
                          ? "text-red-800"
                          : securityStatus.security_level === "warning"
                          ? "text-yellow-800"
                          : "text-green-800"
                      }`}
                    >
                      Login Security Status
                    </h3>
                  </div>
                  <span
                    className={`px-4 py-2 rounded-full font-semibold text-sm ${
                      securityStatus.security_level === "critical"
                        ? "bg-red-200 text-red-800"
                        : securityStatus.security_level === "warning"
                        ? "bg-yellow-200 text-yellow-800"
                        : "bg-green-200 text-green-800"
                    }`}
                  >
                    {securityStatus.security_level.toUpperCase()}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 mb-4">
                  <div className="bg-white rounded-lg p-4">
                    <p className="text-slate-600 text-sm font-semibold mb-1">
                      Currently Logged In
                    </p>
                    <p className="text-2xl font-bold text-slate-800">
                      {securityStatus.is_currently_logged_in ? "Yes" : "No"}
                    </p>
                  </div>

                  <div className="bg-white rounded-lg p-4">
                    <p className="text-slate-600 text-sm font-semibold mb-1">
                      Last Login
                    </p>
                    <p className="text-lg font-bold text-slate-800">
                      {securityStatus.last_login_time
                        ? new Date(
                            securityStatus.last_login_time
                          ).toLocaleString("en-IN", {
                            year: "numeric",
                            month: "short",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                            second: "2-digit",
                          })
                        : "Never"}
                    </p>
                  </div>

                  {securityStatus.last_logout_time && (
                    <div className="bg-white rounded-lg p-4">
                      <p className="text-slate-600 text-sm font-semibold mb-1">
                        Last Logout
                      </p>
                      <p className="text-lg font-bold text-slate-800">
                        {new Date(
                          securityStatus.last_logout_time
                        ).toLocaleString("en-IN", {
                          year: "numeric",
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                          second: "2-digit",
                        })}
                      </p>
                    </div>
                  )}

                  {securityStatus.current_session_duration_minutes !==
                    undefined &&
                    securityStatus.is_currently_logged_in && (
                      <div className="bg-white rounded-lg p-4">
                        <p className="text-slate-600 text-sm font-semibold mb-1">
                          Active Session Duration
                        </p>
                        <p className="text-lg font-bold text-green-600">
                          {securityStatus.current_session_duration_minutes > 60
                            ? `${Math.floor(
                                securityStatus.current_session_duration_minutes /
                                  60
                              )}h ${
                                securityStatus.current_session_duration_minutes %
                                60
                              }m`
                            : `${securityStatus.current_session_duration_minutes} mins`}
                        </p>
                      </div>
                    )}

                  <div className="bg-white rounded-lg p-4">
                    <p className="text-slate-600 text-sm font-semibold mb-1">
                      Suspicious Activities
                    </p>
                    <p
                      className={`text-2xl font-bold ${
                        securityStatus.suspicious_activity_count > 0
                          ? "text-red-600"
                          : "text-green-600"
                      }`}
                    >
                      {securityStatus.suspicious_activity_count}
                    </p>
                  </div>
                </div>

                {securityStatus.risk_factors &&
                  securityStatus.risk_factors.length > 0 && (
                    <div className="bg-white rounded-lg p-4">
                      <p className="text-slate-800 font-semibold mb-2">
                        Risk Factors:
                      </p>
                      <ul className="space-y-1">
                        {securityStatus.risk_factors.map((factor, idx) => (
                          <li
                            key={idx}
                            className="flex items-center space-x-2 text-slate-700"
                          >
                            <span className="w-2 h-2 bg-red-500 rounded-full"></span>
                            <span>{factor}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
              </div>
            )}

            {/* Real-Time Location & Time Information */}
            {realTimeInfo && (
              <div className="bg-gradient-to-r from-blue-600 to-blue-700 rounded-xl shadow-lg p-6 mb-6 text-white">
                <h3 className="text-2xl font-bold mb-6">
                  Real-Time Location & Time Information
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="bg-white bg-opacity-10 rounded-lg p-4 backdrop-blur">
                    <div className="flex items-center space-x-2 mb-2">
                      <Clock className="w-5 h-5" />
                      <p className="text-blue-100 text-sm font-semibold">
                        Current Time
                      </p>
                    </div>
                    <p className="text-xl font-bold">
                      {realTimeInfo.currentTime}
                    </p>
                  </div>

                  <div className="bg-white bg-opacity-10 rounded-lg p-4 backdrop-blur">
                    <div className="flex items-center space-x-2 mb-2">
                      <MapPin className="w-5 h-5" />
                      <p className="text-blue-100 text-sm font-semibold">
                        Current Location
                      </p>
                    </div>
                    <p className="text-xl font-bold">
                      {realTimeInfo.currentLocation}
                    </p>
                  </div>

                  <div className="bg-white bg-opacity-10 rounded-lg p-4 backdrop-blur">
                    <div className="flex items-center space-x-2 mb-2">
                      <Globe className="w-5 h-5" />
                      <p className="text-blue-100 text-sm font-semibold">
                        Timezone
                      </p>
                    </div>
                    <p className="text-lg font-bold truncate">
                      {realTimeInfo.timezone}
                    </p>
                  </div>

                  <div className="bg-white bg-opacity-10 rounded-lg p-4 backdrop-blur">
                    <div className="flex items-center space-x-2 mb-2">
                      <Clock className="w-5 h-5" />
                      <p className="text-blue-100 text-sm font-semibold">
                        Last Login
                      </p>
                    </div>
                    <p className="text-sm font-bold">
                      {new Date(realTimeInfo.lastLoginTime).toLocaleString()}
                    </p>
                  </div>
                </div>

                {realTimeInfo.ipAddress && (
                  <div className="mt-4 bg-white bg-opacity-10 rounded-lg p-4 backdrop-blur">
                    <p className="text-blue-100 text-sm font-semibold mb-1">
                      IP Address
                    </p>
                    <p className="text-lg font-mono font-bold">
                      {realTimeInfo.ipAddress}
                    </p>
                  </div>
                )}

                {realTimeInfo.device && (
                  <div className="mt-3 bg-white bg-opacity-10 rounded-lg p-4 backdrop-blur">
                    <p className="text-blue-100 text-sm font-semibold mb-1">
                      Device
                    </p>
                    <p className="text-lg font-bold">{realTimeInfo.device}</p>
                  </div>
                )}
              </div>
            )}

            {/* Login/Logout Events Timeline */}
            {logs && logs.length > 0 && (
              <div className="bg-white rounded-xl shadow-lg overflow-hidden mb-6 border-l-4 border-indigo-600">
                <div className="bg-gradient-to-r from-indigo-600 to-indigo-700 text-white p-6">
                  <div className="flex items-center space-x-3">
                    <Clock className="w-6 h-6" />
                    <h3 className="text-2xl font-bold">
                      Login/Logout Events & Activity Timeline
                    </h3>
                  </div>
                  <p className="text-indigo-100 text-sm mt-2">
                    Complete timeline of authentication events and system access
                  </p>
                </div>

                <div className="p-6">
                  <div className="space-y-4">
                    {logs.slice(0, 15).map((log) => {
                      const isLogout = log.type === "logout";
                      const isSuspicious =
                        log.status === "suspicious" || log.status === "flagged";

                      return (
                        <div
                          key={log.id}
                          className={`border-l-4 p-4 rounded-lg transition ${
                            isSuspicious
                              ? "border-red-500 bg-red-50"
                              : isLogout
                              ? "border-orange-500 bg-orange-50"
                              : "border-green-500 bg-green-50"
                          }`}
                        >
                          <div className="flex items-start justify-between">
                            <div className="flex-1">
                              <div className="flex items-center space-x-3">
                                {isLogout ? (
                                  <LogOut
                                    className={`w-5 h-5 ${
                                      isSuspicious
                                        ? "text-red-600"
                                        : "text-orange-600"
                                    }`}
                                  />
                                ) : (
                                  <Lock
                                    className={`w-5 h-5 ${
                                      isSuspicious
                                        ? "text-red-600"
                                        : "text-green-600"
                                    }`}
                                  />
                                )}
                                <span
                                  className={`font-bold text-lg ${
                                    isSuspicious
                                      ? "text-red-800"
                                      : isLogout
                                      ? "text-orange-800"
                                      : "text-green-800"
                                  }`}
                                >
                                  {isLogout ? "Logout Event" : "Login Event"}
                                </span>
                                {isSuspicious && (
                                  <span className="px-3 py-1 bg-red-200 text-red-800 text-xs font-bold rounded-full flex items-center space-x-1">
                                    <AlertTriangle className="w-3 h-3" />
                                    <span>{log.status.toUpperCase()}</span>
                                  </span>
                                )}
                              </div>

                              <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                                <div className="flex items-center space-x-2">
                                  <Clock className="w-4 h-4 text-slate-600" />
                                  <span className="text-slate-700 font-semibold">
                                    {new Date(log.timestamp).toLocaleString(
                                      "en-US",
                                      {
                                        year: "numeric",
                                        month: "short",
                                        day: "numeric",
                                        hour: "2-digit",
                                        minute: "2-digit",
                                        second: "2-digit",
                                      }
                                    )}
                                  </span>
                                </div>

                                <div className="flex items-center space-x-2">
                                  <MapPin className="w-4 h-4 text-slate-600" />
                                  <span className="text-slate-700 font-semibold">
                                    {log.location || "Unknown"}
                                  </span>
                                </div>

                                <div className="flex items-center space-x-2">
                                  <Globe className="w-4 h-4 text-slate-600" />
                                  <span className="text-slate-700 font-mono text-xs">
                                    {log.ipAddress || "N/A"}
                                  </span>
                                </div>

                                <div className="flex items-center space-x-2">
                                  <TrendingUp className="w-4 h-4 text-slate-600" />
                                  <span className="text-slate-700 font-semibold">
                                    {log.device || "Unknown"}
                                  </span>
                                </div>
                              </div>

                              {log.actorName && (
                                <div className="mt-2 text-sm">
                                  <p className="text-slate-600">
                                    <span className="font-semibold">
                                      Actor:
                                    </span>{" "}
                                    {log.actorName}
                                    {log.actorPhone && ` (${log.actorPhone})`}
                                  </p>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {logs.length > 15 && (
                    <div className="mt-4 p-3 bg-slate-100 rounded-lg text-center text-slate-600 text-sm">
                      Showing 15 of {logs.length} events
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Login Activity Table */}
            <div className="bg-white rounded-xl shadow-lg overflow-hidden mb-6">
              <div className="bg-slate-800 text-white p-6">
                <div className="flex items-center space-x-4">
                  <div>
                    <h3 className="text-xl font-bold">Login Activity Report</h3>
                    <p className="text-slate-300 text-sm">
                      Account: {phoneNumber}
                    </p>
                    {logs && logs.length > 0 && logs[0].userName && (
                      <>
                        <p className="text-slate-300 text-sm mt-1">
                          User: {logs[0].userName}
                        </p>
                        <p className="text-slate-300 text-sm">
                          Email: {logs[0].email}
                        </p>
                      </>
                    )}
                  </div>
                  {logs && logs.length > 0 && logs[0].photoUrl && (
                    <div className="ml-auto">
                      <img
                        src={logs[0].photoUrl}
                        alt="Profile"
                        className="w-24 h-24 rounded-full object-cover border-2 border-white shadow-lg"
                      />
                    </div>
                  )}
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-slate-100 border-b border-slate-200">
                    <tr>
                      <th className="px-6 py-4 text-left text-sm font-semibold text-slate-700">
                        Event Type
                      </th>
                      <th className="px-6 py-4 text-left text-sm font-semibold text-slate-700">
                        Time
                      </th>
                      <th className="px-6 py-4 text-left text-sm font-semibold text-slate-700">
                        Location
                      </th>
                      <th className="px-6 py-4 text-left text-sm font-semibold text-slate-700">
                        IP Address
                      </th>
                      <th className="px-6 py-4 text-left text-sm font-semibold text-slate-700">
                        Device
                      </th>
                      <th className="px-6 py-4 text-left text-sm font-semibold text-slate-700">
                        Status
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {logs && logs.length > 0 ? (
                      logs.map((log) => (
                        <tr
                          key={log.id}
                          className={`${
                            log.status === "flagged"
                              ? "bg-red-50"
                              : log.status === "suspicious"
                              ? "bg-yellow-50"
                              : "bg-white"
                          } hover:bg-opacity-75 transition`}
                        >
                          <td className="px-6 py-4">
                            <div className="flex items-center space-x-2">
                              {log.event_type === "logout" ? (
                                <LogOut className="w-4 h-4 text-slate-400" />
                              ) : (
                                <Clock className="w-4 h-4 text-slate-400" />
                              )}
                              <span className="text-sm text-slate-700 font-semibold">
                                {log.event_type?.toUpperCase() || "LOGIN"}
                              </span>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex items-center space-x-2">
                              <Clock className="w-4 h-4 text-slate-400" />
                              <span className="text-sm text-slate-700">
                                {new Date(log.timestamp).toLocaleString()}
                              </span>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex items-center space-x-2">
                              <MapPin className="w-4 h-4 text-slate-400" />
                              <span className="text-sm text-slate-700">
                                {log.location}
                              </span>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <span className="text-sm text-slate-700 font-mono">
                              {log.ipAddress}
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            <span className="text-sm text-slate-700">
                              {log.device}
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            {log.status === "flagged" && (
                              <div className="flex items-center space-x-2">
                                <AlertTriangle className="w-5 h-5 text-red-600" />
                                <span className="text-sm font-bold text-red-700">
                                  FLAGGED
                                </span>
                              </div>
                            )}
                            {log.status === "suspicious" && (
                              <div className="flex items-center space-x-2">
                                <AlertTriangle className="w-5 h-5 text-yellow-600" />
                                <span className="text-sm font-bold text-yellow-700">
                                  SUSPICIOUS
                                </span>
                              </div>
                            )}
                            {log.status === "normal" && (
                              <span className="text-sm text-green-700 font-semibold">
                                Normal
                              </span>
                            )}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td
                          colSpan={6}
                          className="px-6 py-8 text-center text-slate-600"
                        >
                          No login activity found for this number.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Hacker Activities Section */}
            {hackerActivities && hackerActivities.length > 0 && (
              <div className="bg-red-50 rounded-xl shadow-lg overflow-hidden mb-6 border-2 border-red-300">
                <div className="bg-red-600 text-white p-6">
                  <div className="flex items-center space-x-3">
                    <AlertTriangle className="w-6 h-6" />
                    <h3 className="text-2xl font-bold">
                      Hacker Activities Detected ({hackerActivities.length})
                    </h3>
                  </div>
                  <p className="text-red-100 text-sm mt-2">
                    Unauthorized access and message modification attempts
                    detected on this account
                  </p>
                </div>

                <div className="p-6 space-y-4">
                  {hackerActivities.map((activity) => (
                    <div
                      key={activity.id}
                      className={`border-l-4 p-4 rounded-lg ${getSeverityColor(
                        activity.severity
                      )}`}
                    >
                      <div className="flex items-start justify-between mb-2">
                        <div>
                          <h4 className="font-bold text-lg">
                            {activity.activity_type
                              .replace(/_/g, " ")
                              .toUpperCase()}
                          </h4>
                          <p className="text-sm mt-1">
                            Time:{" "}
                            {new Date(activity.timestamp).toLocaleString()}
                          </p>
                          {activity.modified_by && (
                            <p className="text-sm">
                              Modified by:{" "}
                              <span className="font-semibold">
                                {activity.modified_by}
                              </span>
                            </p>
                          )}
                        </div>
                        <span
                          className={`px-3 py-1 rounded-full text-xs font-bold ${
                            activity.severity === "critical"
                              ? "bg-red-600 text-white"
                              : activity.severity === "high"
                              ? "bg-orange-600 text-white"
                              : activity.severity === "medium"
                              ? "bg-yellow-600 text-white"
                              : "bg-blue-600 text-white"
                          }`}
                        >
                          {activity.severity.toUpperCase()}
                        </span>
                      </div>

                      <p className="text-sm my-3">{activity.description}</p>

                      {activity.chat_modification && (
                        <div className="bg-white bg-opacity-50 rounded-lg p-3 mt-3 space-y-2">
                          <p className="font-semibold text-sm">
                            Chat Modification Details:
                          </p>
                          <div>
                            <p className="text-xs font-semibold text-slate-600">
                              Original Message:
                            </p>
                            <p className="text-sm italic text-slate-700">
                              "{activity.chat_modification.original_message}"
                            </p>
                          </div>
                          <div>
                            <p className="text-xs font-semibold text-slate-600">
                              Modified Message:
                            </p>
                            <p className="text-sm italic text-red-700">
                              "{activity.chat_modification.modified_message}"
                            </p>
                          </div>
                          <div className="flex items-center space-x-4 text-xs">
                            <span>
                              Similarity:{" "}
                              <span className="font-bold">
                                {(
                                  activity.chat_modification.similarity_score *
                                  100
                                ).toFixed(1)}
                                %
                              </span>
                            </span>
                            <span>
                              Modified At:{" "}
                              {new Date(
                                activity.chat_modification.modification_time
                              ).toLocaleString()}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Security Recommendations */}
            {logs && logs.length > 0 && (
              <div
                className={`p-6 border-t-4 rounded-xl ${
                  logs.some(
                    (l) => l.status === "suspicious" || l.status === "flagged"
                  )
                    ? "bg-red-50 border-red-600"
                    : "bg-green-50 border-green-600"
                }`}
              >
                <div className="flex items-start space-x-3">
                  <AlertTriangle
                    className={`w-6 h-6 flex-shrink-0 mt-1 ${
                      logs.some(
                        (l) =>
                          l.status === "suspicious" || l.status === "flagged"
                      )
                        ? "text-red-600"
                        : "text-green-600"
                    }`}
                  />
                  <div>
                    <h4
                      className={`font-bold mb-2 text-lg ${
                        logs.some(
                          (l) =>
                            l.status === "suspicious" || l.status === "flagged"
                        )
                          ? "text-red-800"
                          : "text-green-800"
                      }`}
                    >
                      {logs.some(
                        (l) =>
                          l.status === "suspicious" || l.status === "flagged"
                      )
                        ? "Security Recommendations"
                        : "Security Status"}
                    </h4>
                    {logs.some(
                      (l) => l.status === "suspicious" || l.status === "flagged"
                    ) ? (
                      <ul className="list-disc list-inside text-red-700 text-sm space-y-1">
                        <li>
                          {
                            logs.filter(
                              (l) =>
                                l.status === "flagged" ||
                                l.status === "suspicious"
                            ).length
                          }{" "}
                          suspicious login attempt(s) detected
                        </li>
                        <li>Consider enabling two-factor authentication</li>
                        <li>
                          Review and revoke access from unrecognized devices
                        </li>
                        <li>
                          Update password if suspicious activity is confirmed
                        </li>
                        <li>
                          Check for unauthorized message modifications and chat
                          tampering
                        </li>
                      </ul>
                    ) : (
                      <ul className="list-disc list-inside text-green-700 text-sm space-y-1">
                        <li>All login activities appear normal</li>
                        <li>No suspicious patterns detected</li>
                        <li>Your account security is in good standing</li>
                        <li>No unauthorized modifications detected</li>
                      </ul>
                    )}
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
