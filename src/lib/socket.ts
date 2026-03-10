import { io, Socket } from "socket.io-client";

// Determine Socket Server URL based on environment
function getSocketServerURL(): string {
  // If env variable is set, use it
  if (import.meta.env.VITE_SOCKET_SERVER_URL) {
    return import.meta.env.VITE_SOCKET_SERVER_URL;
  }

  // If running on localhost/127.0.0.1, default to localhost
  const host = window.location.hostname;
  if (host === "localhost" || host === "127.0.0.1") {
    return "http://localhost:3001";
  }

  // For mobile/other devices accessing by IP or hostname
  // Construct the socket URL using the same host as the frontend
  const protocol = window.location.protocol;
  const port = 3001; // Backend port
  return `${protocol}//${window.location.hostname}:${port}`;
}

const SOCKET_SERVER_URL = getSocketServerURL();

let socket: Socket | null = null;

// Helper to get device information
function getDeviceInfo(): string {
  const ua = navigator.userAgent;

  // Detect browser
  let browser = "Unknown";
  if (ua.includes("Chrome")) browser = "Chrome";
  else if (ua.includes("Safari")) browser = "Safari";
  else if (ua.includes("Firefox")) browser = "Firefox";
  else if (ua.includes("Edge")) browser = "Edge";

  // Detect OS
  let os = "Unknown";
  if (ua.includes("Windows")) os = "Windows";
  else if (ua.includes("Mac")) os = "macOS";
  else if (ua.includes("Linux")) os = "Linux";
  else if (ua.includes("iPhone") || ua.includes("iPad")) os = "iOS";
  else if (ua.includes("Android")) os = "Android";

  return `${browser} on ${os}`;
}

// Helper to get approximate location using Geolocation API (more accurate)
async function getLocationFromGeolocation(): Promise<{
  location: string;
  lat: number;
  lng: number;
} | null> {
  return new Promise((resolve) => {
    if (!navigator.geolocation) {
      resolve(null);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;
        try {
          // Reverse geocode using Nominatim (OpenStreetMap)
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
          resolve({
            location: `${city}, ${country}`,
            lat: latitude,
            lng: longitude,
          });
        } catch {
          resolve({
            location: `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`,
            lat: latitude,
            lng: longitude,
          });
        }
      },
      () => {
        // If geolocation fails, resolve null
        resolve(null);
      },
      { timeout: 5000, maximumAge: 0 }
    );
  });
}

// Helper to get approximate location (IP-based as fallback)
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

export const initSocket = async (userId: string): Promise<Socket> => {
  if (socket) {
    return socket;
  }

  socket = io(SOCKET_SERVER_URL, {
    query: { userId },
    transports: ["websocket", "polling"],
  });

  // Emit login event with device and location info
  socket.on("connect", async () => {
    const device = getDeviceInfo();
    let location = "Unknown Location";
    let ipAddress = "Unknown";

    // Try to get precise location using Geolocation API first
    const geoLocation = await getLocationFromGeolocation();
    if (geoLocation) {
      location = geoLocation.location;
    } else {
      // Fall back to IP-based geolocation if browser geolocation fails
      location = await getLocationFromIP();
    }

    // Get IP address
    ipAddress = await getIPAddress();

    socket?.emit("user-login", {
      userId,
      device,
      location,
      ipAddress,
      timestamp: new Date().toISOString(),
    });
  });

  return socket;
};

export const getSocket = (): Socket | null => {
  return socket;
};

export const disconnectSocket = (): void => {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
};
