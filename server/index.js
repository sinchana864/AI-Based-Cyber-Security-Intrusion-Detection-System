import express from "express";
import { createServer } from "http";
import { Server } from "socket.io";
import cors from "cors";
import dotenv from "dotenv";
import { MongoClient, ObjectId } from "mongodb";
import path from "path";
import { fileURLToPath } from "url";

dotenv.config();

const app = express();
const httpServer = createServer(app);

const io = new Server(httpServer, {
  cors: {
    origin: process.env.FRONTEND_URL || "http://localhost:5173/",
    methods: ["GET", "POST"],
    credentials: true,
  },
  maxHttpBufferSize: 50 * 1024 * 1024, // 50 MB for large audio/video
});

// MongoDB connection
const mongoUrl = process.env.MONGODB_URI;
const dbName = process.env.MONGODB_DB || "securechat";
const client = new MongoClient(mongoUrl);
let db = null;

async function connectMongoDB() {
  try {
    await client.connect();
    db = client.db(dbName);
    console.log("Connected to MongoDB");

    // Create collections if they don't exist
    const collections = await db.listCollections().toArray();
    const collectionNames = collections.map((c) => c.name);

    if (!collectionNames.includes("user_profiles")) {
      await db.createCollection("user_profiles");
      await db
        .collection("user_profiles")
        .createIndex({ clerk_user_id: 1 }, { unique: true });
    }

    if (!collectionNames.includes("chat_messages")) {
      await db.createCollection("chat_messages");
      await db.collection("chat_messages").createIndex({ sender_id: 1 });
      await db.collection("chat_messages").createIndex({ receiver_id: 1 });
    }

    if (!collectionNames.includes("security_logs")) {
      await db.createCollection("security_logs");
      await db.collection("security_logs").createIndex({ user_id: 1 });
      await db.collection("security_logs").createIndex({ log_type: 1 });
      // index source+destination+log_type to speed lookups for attack paths
      await db
        .collection("security_logs")
        .createIndex({ source: 1, destination: 1, log_type: 1 });
    }
  } catch (error) {
    console.error("MongoDB connection error:", error);
    process.exit(1);
  }
}

app.use(cors());
app.use(express.json());

// Middleware to ensure DB is connected before handling requests
function requireDb(req, res, next) {
  if (!db) {
    return res.status(503).json({ error: "Database not connected yet" });
  }
  next();
}

app.use(requireDb);

let hackerModeEnabled = false;
const connectedUsers = new Map();
const connectedHackerSockets = new Set();
const pendingReviews = new Map(); // reviewId -> { senderId, receiverId, originalMessage, messageType, timestamp }

function calculateLevenshteinDistance(str1, str2) {
  const len1 = str1.length;
  const len2 = str2.length;
  const matrix = [];

  for (let i = 0; i <= len1; i++) {
    matrix[i] = [i];
  }

  for (let j = 0; j <= len2; j++) {
    matrix[0][j] = j;
  }

  for (let i = 1; i <= len1; i++) {
    for (let j = 1; j <= len2; j++) {
      if (str1[i - 1] === str2[j - 1]) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1,
          matrix[i][j - 1] + 1,
          matrix[i - 1][j] + 1
        );
      }
    }
  }

  return matrix[len1][len2];
}

function calculateSimilarityPercentage(str1, str2) {
  const distance = calculateLevenshteinDistance(str1, str2);
  const maxLength = Math.max(str1.length, str2.length);

  if (maxLength === 0) return 100;

  const similarity = ((maxLength - distance) / maxLength) * 100;
  return Math.round(similarity * 100) / 100;
}

function simulateMITMAttack(originalMessage) {
  const attacks = [
    (msg) => msg.replace(/\d+/g, (num) => String(parseInt(num) + 4)),
    (msg) => msg.replace(/meet/gi, "cancel meeting"),
    (msg) => msg.replace(/yes/gi, "no"),
    (msg) => msg.replace(/no/gi, "yes"),
    (msg) => msg.replace(/tomorrow/gi, "next week"),
    (msg) => msg.replace(/5/g, "9"),
    (msg) => msg + " SEND MONEY URGENTLY",
    (msg) => msg.replace(/safe/gi, "unsafe"),
    (msg) => msg.replace(/good/gi, "bad"),
  ];

  const attack = attacks[Math.floor(Math.random() * attacks.length)];
  return attack(originalMessage);
}

// REST API Endpoints for user profiles
app.post("/api/users", async (req, res) => {
  try {
    const { clerk_user_id, email, photo_url, name } = req.body;
    console.log("POST /api/users", { clerk_user_id, email, name });

    const existingUser = await db
      .collection("user_profiles")
      .findOne({ clerk_user_id });
    if (existingUser) {
      return res.json(existingUser);
    }

    const result = await db.collection("user_profiles").insertOne({
      clerk_user_id,
      email,
      photo_url,
      name: name || "",
      date_of_birth: null,
      gender: "",
      phone_number: "",
      location: "",
      is_registered: false,
      created_at: new Date(),
      updated_at: new Date(),
    });

    const user = await db
      .collection("user_profiles")
      .findOne({ _id: result.insertedId });
    if (user) {
      user.id = user._id.toString();
    }
    res.json(user);
  } catch (error) {
    console.error("Error creating user:", error);
    res.status(500).json({ error: error.message });
  }
});

app.get("/api/users/:clerk_user_id", async (req, res) => {
  try {
    const user = await db
      .collection("user_profiles")
      .findOne({ clerk_user_id: req.params.clerk_user_id });
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }
    user.id = user._id.toString();
    res.json(user);
  } catch (error) {
    console.error("Error fetching user:", error);
    res.status(500).json({ error: error.message });
  }
});

// List users (registered) with optional exclude and limit
app.get("/api/users", async (req, res) => {
  try {
    const exclude = req.query.exclude;
    const limit = parseInt(req.query.limit) || 10;

    const query = { is_registered: true };
    if (exclude) {
      query.clerk_user_id = { $ne: String(exclude) };
    }

    const cursor = db.collection("user_profiles").find(query).limit(limit);
    const users = await cursor.toArray();
    const mapped = users.map((u) => ({ ...u, id: u._id.toString() }));
    res.json(mapped);
  } catch (error) {
    console.error("Error listing users:", error);
    res.status(500).json({ error: error.message });
  }
});

// Return list of currently connected clerk_user_ids
app.get("/api/active-users", async (req, res) => {
  try {
    const active = Array.from(connectedUsers.keys());
    res.json(active);
  } catch (err) {
    console.error("Error fetching active users:", err);
    res.status(500).json({ error: "Failed to fetch active users" });
  }
});

app.put("/api/users/:clerk_user_id", async (req, res) => {
  try {
    const { clerk_user_id } = req.params;
    console.log("PUT /api/users/", clerk_user_id, "body:", req.body);
    const {
      name,
      date_of_birth,
      gender,
      phone_number,
      location,
      photo_url,
      is_registered,
    } = req.body;

    // If a phone number is provided, validate uniqueness across other users
    if (phone_number !== undefined && String(phone_number).trim() !== "") {
      const normalized = String(phone_number).replace(/\D/g, "");
      const existing = await db.collection("user_profiles").findOne({
        // store phone numbers as plain digits; try exact match on normalized digits
        phone_number: { $regex: `^${normalized}$` },
        clerk_user_id: { $ne: clerk_user_id },
      });
      if (existing) {
        return res
          .status(400)
          .json({ error: "Phone number already in use by another account" });
      }
    }

    const updatePayload = {
      updated_at: new Date(),
    };

    if (name !== undefined) updatePayload.name = name;
    if (date_of_birth !== undefined)
      updatePayload.date_of_birth = date_of_birth;
    if (gender !== undefined) updatePayload.gender = gender;
    if (phone_number !== undefined) updatePayload.phone_number = phone_number;
    if (location !== undefined) updatePayload.location = location;
    if (photo_url !== undefined) updatePayload.photo_url = photo_url;
    if (is_registered !== undefined)
      updatePayload.is_registered = !!is_registered;

    const result = await db
      .collection("user_profiles")
      .updateOne({ clerk_user_id }, { $set: updatePayload });

    console.log("Update result:", result.result || result);

    if (result.matchedCount === 0) {
      return res.status(404).json({ error: "User not found" });
    }

    const user = await db
      .collection("user_profiles")
      .findOne({ clerk_user_id });
    if (user) {
      user.id = user._id.toString();
    }
    res.json(user);
  } catch (error) {
    console.error("Error updating user:", error);
    res.status(500).json({ error: error.message });
  }
});

// Get messages between two clerk_user_ids
app.get("/api/messages", async (req, res) => {
  try {
    const { userA, userB } = req.query;
    if (!userA || !userB) {
      return res
        .status(400)
        .json({ error: "userA and userB query params are required" });
    }

    const query = {
      $or: [
        { sender_id: String(userA), receiver_id: String(userB) },
        { sender_id: String(userB), receiver_id: String(userA) },
      ],
    };

    const cursor = db
      .collection("chat_messages")
      .find(query)
      .sort({ created_at: 1 });
    const messages = await cursor.toArray();
    const mapped = messages.map((m) => ({ ...m, id: m._id.toString() }));
    res.json(mapped);
  } catch (error) {
    console.error("Error fetching messages:", error);
    res.status(500).json({ error: error.message });
  }
});

io.on("connection", (socket) => {
  console.log("User connected:", socket.id);

  const userId = socket.handshake.query.userId;
  if (userId) {
    connectedUsers.set(userId, socket.id);
  }

  socket.on("user-login", async (loginData) => {
    try {
      const {
        userId: clerkUserId,
        device,
        location,
        ipAddress,
        timestamp,
      } = loginData;

      // Get user profile to find phone number and ObjectId
      const user = await db
        .collection("user_profiles")
        .findOne({ clerk_user_id: clerkUserId });

      if (!user) {
        console.error("User not found for login event:", clerkUserId);
        return;
      }

      // Determine if login is suspicious (for now, mark as normal by default)
      // You can add logic here to detect suspicious patterns
      const status = "normal";

      // Record login in security_logs
      const loginLog = {
        user_id: user._id.toString(),
        phone_number: user.phone_number || "",
        log_type: "login",
        device: device || "Unknown",
        location: location || "Unknown",
        actor_clerk_id: body.actorId || null,
        actor_name: body.actorName || null,
        actor_phone: body.actorPhone || null,
        created_at: new Date(timestamp),
        updated_at: new Date(),
      };

      await db.collection("security_logs").insertOne(loginLog);
      console.log(
        `Login recorded for user: ${clerkUserId}, Phone: ${user.phone_number}`
      );
    } catch (err) {
      console.error("Error recording login:", err);
    }
  });

  socket.on("toggle-hacker-mode", ({ enabled }) => {
    hackerModeEnabled = enabled;
    console.log("Hacker mode:", hackerModeEnabled ? "ENABLED" : "DISABLED");
  });

  socket.on("join-hacker-room", (payload) => {
    console.log("Socket joined hacker room:", socket.id, payload || "");
    connectedHackerSockets.add(socket.id);
    // If there are pending reviews queued while no reviewer was connected,
    // send them to this newly joined hacker socket so they can process them.
    try {
      for (const [reviewId, review] of pendingReviews.entries()) {
        const reviewPayload = {
          reviewId,
          senderId: review.senderId,
          receiverId: review.receiverId,
          originalMessage: review.originalMessage,
          messageType: review.messageType,
          timestamp: review.timestamp,
          fileData: review.fileData,
          fileName: review.fileName,
          fileType: review.fileType,
        };

        // Determine which event to emit based on message type
        const eventName =
          review.messageType === "image" ||
          review.messageType === "video" ||
          review.messageType === "file"
            ? "hacker-intercept-message"
            : "hacker-review-message";

        socket.emit(eventName, reviewPayload);
        console.log(
          "Delivered pending review to",
          socket.id,
          "reviewId:",
          reviewId,
          "event:",
          eventName
        );
      }
    } catch (err) {
      console.error(
        "Error delivering pending reviews to new hacker socket:",
        err
      );
    }
  });

  socket.on("leave-hacker-room", () => {
    connectedHackerSockets.delete(socket.id);
  });

  socket.on("hacker-intercept-message", (payload) => {
    try {
      const {
        reviewId,
        senderId,
        receiverId,
        originalMessage,
        messageType,
        timestamp,
        fileData,
        fileName,
        fileType,
      } = payload;

      console.log(
        `[HACKER INTERCEPT] ${messageType} from ${senderId} to ${receiverId}, reviewId: ${reviewId}`
      );

      // Store the pending review with file data
      pendingReviews.set(reviewId, {
        senderId,
        receiverId,
        originalMessage,
        messageType,
        timestamp,
        fileData,
        fileName,
        fileType,
      });

      // Emit to all connected hacker sockets
      const hackerPayload = {
        reviewId,
        senderId,
        receiverId,
        originalMessage,
        messageType,
        timestamp,
        fileData,
        fileName,
        fileType,
      };

      for (const sockId of connectedHackerSockets) {
        io.to(sockId).emit("hacker-intercept-message", hackerPayload);
      }

      console.log(
        `[HACKER INTERCEPT] Routed to ${connectedHackerSockets.size} hacker sockets`
      );
    } catch (err) {
      console.error("Error handling hacker-intercept-message:", err);
    }
  });

  socket.on("send-message", async (messageData) => {
    try {
      const {
        senderId,
        receiverId,
        message,
        messageType,
        timestamp,
        originalMessage,
        modifiedMessage: clientModifiedMessage,
        isTampered: clientIsTampered,
        forHackerReview,
      } = messageData;

      console.log(
        `[${messageType.toUpperCase()}] Message received: ${
          message?.length || 0
        } chars from ${senderId} to ${receiverId}`
      );

      // Use client-provided original message if available (from hacker mode)
      const actualOriginalMessage = originalMessage || message;
      let finalMessage = message;
      let modifiedMessage = clientModifiedMessage || null;
      let isTampered = clientIsTampered || false;
      let similarityScore = null;

      // If this message is marked for hacker review, route it to connected
      // hacker sockets and wait for a response instead of delivering
      // immediately to the receiver. We route based on the explicit flag
      // `forHackerReview` to avoid missing routed messages due to a
      // server-side mode desync.
      if (forHackerReview && messageType === "text") {
        console.log(
          "Routing to hacker review (forHackerReview=true). serverHackerMode=",
          hackerModeEnabled
        );
        const reviewId = new ObjectId().toString();
        pendingReviews.set(reviewId, {
          senderId,
          receiverId,
          originalMessage: actualOriginalMessage,
          messageType,
          timestamp,
        });

        const reviewPayload = {
          reviewId,
          senderId,
          receiverId,
          originalMessage: actualOriginalMessage,
          messageType,
          timestamp,
        };

        // Emit to all connected hacker sockets
        for (const sockId of connectedHackerSockets) {
          io.to(sockId).emit("hacker-review-message", reviewPayload);
        }

        console.log("Routed message to hacker review, reviewId:", reviewId);

        // Optionally acknowledge sender that message is pending review
        const senderSocketId = connectedUsers.get(senderId);
        if (senderSocketId) {
          io.to(senderSocketId).emit("review-pending", {
            reviewId,
            senderId,
            receiverId,
            timestamp,
          });
        }

        // Do not forward to receiver yet
        return;
      }

      // Disabled automatic server-side MITM tampering. Honor client-side tamper.
      if (clientIsTampered) {
        finalMessage = message;
        modifiedMessage = message;
        isTampered = true;
        similarityScore = calculateSimilarityPercentage(
          actualOriginalMessage,
          message
        );
        console.log("Client-side Hacker Mode Applied:");
        console.log("Original:", actualOriginalMessage);
        console.log("Modified:", message);
        console.log("Similarity:", similarityScore + "%");
      } else {
        finalMessage = actualOriginalMessage;
        isTampered = false;
        modifiedMessage = null;
      }

      // Generate an ObjectId for this message so we can emit immediately
      const generatedId = new ObjectId();

      const responseData = {
        id: generatedId.toString(),
        senderId,
        receiverId,
        message: finalMessage,
        originalMessage: actualOriginalMessage,
        modifiedMessage: modifiedMessage || (isTampered ? message : null),
        isTampered,
        similarityScore,
        messageType,
        timestamp,
        deleted: false,
      };

      // Emit the message to the receiver immediately so large media isn't dropped
      const receiverSocketId = connectedUsers.get(receiverId);
      if (receiverSocketId) {
        io.to(receiverSocketId).emit("receive-message", responseData);
      }

      // Notify the sender only if tampered (preserve original behavior)
      const senderSocketId = connectedUsers.get(senderId);
      if (senderSocketId && isTampered) {
        io.to(senderSocketId).emit("receive-message", {
          ...responseData,
          senderId: receiverId,
          receiverId: senderId,
        });
      }

      // Try to persist the message to DB. If DB insert fails (e.g., payload too large),
      // do not block emitting to clients — just log the error.
      try {
        await db.collection("chat_messages").insertOne({
          _id: generatedId,
          sender_id: senderId,
          receiver_id: receiverId,
          original_message: actualOriginalMessage,
          modified_message: modifiedMessage || (isTampered ? message : null),
          is_tampered: isTampered,
          similarity_score: similarityScore,
          message_type: messageType,
          created_at: new Date(),
        });
        // If the message was tampered (MITM), store a security log entry for this attack
        if (isTampered) {
          try {
            await db.collection("security_logs").insertOne({
              source: String(senderId),
              destination: String(receiverId),
              log_type: "mitm_attack",
              compromisedBetween: responseData.modifiedMessage
                ? responseData.modifiedMessage
                : "Unknown",
              hackerNodeLabel: responseData.modifiedMessage
                ? "HACKER NODE"
                : "HACKER NODE",
              message_id: generatedId,
              original_message: actualOriginalMessage,
              modified_message: modifiedMessage || null,
              similarity_score: similarityScore,
              created_at: new Date(),
            });
          } catch (logErr) {
            console.error("Failed to persist security log:", logErr);
          }
        }
      } catch (dbErr) {
        console.error("Failed to persist message (DB error):", dbErr);
      }
    } catch (error) {
      console.error("Error handling message:", error);
    }
  });

  // Delete message handler - marks message as deleted if requester is the sender
  socket.on("delete-message", async (data) => {
    try {
      const { messageId, requesterId } = data;
      if (!messageId || !requesterId) return;

      const msg = await db
        .collection("chat_messages")
        .findOne({ _id: new ObjectId(String(messageId)) });
      if (!msg) return;

      // Only allow sender to delete their own message in this simple implementation
      if (String(msg.sender_id) !== String(requesterId)) return;

      // Preserve backups so that messages can be restored if needed
      await db.collection("chat_messages").updateOne(
        { _id: new ObjectId(String(messageId)) },
        {
          $set: {
            original_message: "[message deleted]",
            modified_message: null,
            is_tampered: false,
            deleted: true,
          },
          $setOnInsert: {},
          $currentDate: {},
          $push: {},
          $unset: {},
        }
      );

      // store backup of original/modified in a separate field (atomic read/write)
      await db.collection("chat_messages").updateOne(
        { _id: new ObjectId(String(messageId)) },
        {
          $set: {
            backup_original: msg.original_message || null,
            backup_modified: msg.modified_message || null,
          },
        }
      );

      const payload = {
        id: messageId,
        messageId,
        deleted: true,
      };

      // notify the original receiver if connected
      const receiverSocketId = connectedUsers.get(msg.receiver_id);
      if (receiverSocketId)
        io.to(receiverSocketId).emit("message-deleted", payload);

      // notify the sender (requester)
      const senderSocketId = connectedUsers.get(requesterId);
      if (senderSocketId)
        io.to(senderSocketId).emit("message-deleted", payload);
    } catch (err) {
      console.error("Error deleting message:", err);
    }
  });

  // Restore message handler - allows sender to restore their own message if backup exists
  socket.on("restore-message", async (data) => {
    try {
      const { messageId, requesterId } = data;
      if (!messageId || !requesterId) return;

      const msg = await db
        .collection("chat_messages")
        .findOne({ _id: new ObjectId(String(messageId)) });
      if (!msg) return;

      if (String(msg.sender_id) !== String(requesterId)) return;

      // If backups exist, restore them; otherwise set a placeholder
      const restoredOriginal = msg.backup_original || "[message restored]";
      const restoredModified = msg.backup_modified || null;

      await db.collection("chat_messages").updateOne(
        { _id: new ObjectId(String(messageId)) },
        {
          $set: {
            original_message: restoredOriginal,
            modified_message: restoredModified,
            is_tampered: !!restoredModified,
            deleted: false,
          },
          $unset: { backup_original: "", backup_modified: "" },
        }
      );

      const payload = {
        id: messageId,
        messageId,
        deleted: false,
      };

      // notify the original receiver if connected
      const receiverSocketId = connectedUsers.get(msg.receiver_id);
      if (receiverSocketId)
        io.to(receiverSocketId).emit("message-restored", payload);

      // notify the sender (requester)
      const senderSocketId = connectedUsers.get(requesterId);
      if (senderSocketId)
        io.to(senderSocketId).emit("message-restored", payload);
    } catch (err) {
      console.error("Error restoring message:", err);
    }
  });

  socket.on("disconnect", () => {
    console.log("User disconnected:", socket.id);
    for (const [userId, socketId] of connectedUsers.entries()) {
      if (socketId === socket.id) {
        connectedUsers.delete(userId);
        break;
      }
    }
    // cleanup hacker room membership
    if (connectedHackerSockets.has(socket.id))
      connectedHackerSockets.delete(socket.id);
  });
});

// Hacker response handler - receives edits from hacker UI and forwards to receiver
io.on && io.of && io.of("/") && io.of("/").adapter; // no-op to keep linter happy
io.on?.call && console.log; // no-op

// Listen for hacker-response events from any socket
io.on("connection", (rootSocket) => {
  rootSocket.on("hacker-response", async (payload) => {
    try {
      const { reviewId, modifiedMessage, fileData, fileName, fileType } =
        payload || {};

      console.log(
        `[HACKER RESPONSE] Received: reviewId=${reviewId}, modifiedMessage="${modifiedMessage}", hasFileData=${!!fileData}, fileName=${fileName}`
      );

      if (!reviewId) return;
      const pending = pendingReviews.get(reviewId);
      if (!pending) {
        console.warn("No pending review for id:", reviewId);
        return;
      }

      const { senderId, receiverId, originalMessage, messageType, timestamp } =
        pending;

      const generatedId = new ObjectId();

      // Handle both text and file responses
      let isTampered = false;
      let similarityScore = 100;
      let finalMessage = originalMessage;
      let finalFileData = null;
      let finalFileName = null;
      let finalFileType = null;

      // For text messages, check if modified
      if (messageType === "text") {
        // Treat empty modified message as no modification
        const actualModifiedMessage = (modifiedMessage || "").trim()
          ? modifiedMessage
          : originalMessage;

        isTampered =
          String(actualModifiedMessage || "") !== String(originalMessage || "");
        similarityScore = isTampered
          ? calculateSimilarityPercentage(
              originalMessage || "",
              actualModifiedMessage || ""
            )
          : 100;
        finalMessage = actualModifiedMessage;

        // Also handle file attachments with text messages
        if (fileData) {
          finalFileData = fileData;
          finalFileName = fileName;
          finalFileType = fileType;
          // Mark as tampered if file was added (message got a file attachment)
          if (!isTampered) {
            isTampered = true;
          }
        }
      } else if (
        messageType === "image" ||
        messageType === "video" ||
        messageType === "file"
      ) {
        // For file messages, check if file data changed
        isTampered = fileData && fileData !== pending.fileData;
        finalFileData = fileData || pending.fileData;
        finalFileName = fileName || pending.fileName;
        finalFileType = fileType || pending.fileType;

        console.log(
          `[HACKER RESPONSE] File message: modified=${isTampered}, fileName=${finalFileName}, fileType=${finalFileType}, dataSize=${
            finalFileData?.length || 0
          }`
        );
      }

      // Compute risk level
      const riskLevel = similarityScore < 80 ? "HIGH" : "LOW";

      const responseData = {
        id: generatedId.toString(),
        senderId,
        receiverId,
        message: finalMessage,
        originalMessage,
        modifiedMessage:
          messageType === "text" && isTampered ? modifiedMessage : null,
        isTampered,
        similarityScore,
        riskLevel,
        messageType,
        timestamp: timestamp || new Date().toISOString(),
        deleted: false,
        fileData: finalFileData,
        fileName: finalFileName,
        fileType: finalFileType,
      };

      console.log(
        `[HACKER RESPONSE] Forwarding: message="${finalMessage}", fileName=${finalFileName}, fileType=${finalFileType}`
      );

      // Forward to receiver
      const receiverSocketId = connectedUsers.get(receiverId);
      if (receiverSocketId) {
        io.to(receiverSocketId).emit("receive-message", responseData);
      }

      // Notify sender as well so their chat can update
      const senderSocketId = connectedUsers.get(senderId);
      if (senderSocketId) {
        io.to(senderSocketId).emit("receive-message", responseData);
      }

      // Persist message and security log
      try {
        await db.collection("chat_messages").insertOne({
          _id: generatedId,
          sender_id: senderId,
          receiver_id: receiverId,
          original_message: originalMessage,
          modified_message:
            messageType === "text" && isTampered ? modifiedMessage : null,
          is_tampered: isTampered,
          similarity_score: similarityScore,
          message_type: messageType,
          file_data: finalFileData || null,
          file_name: finalFileName || null,
          file_type: finalFileType || null,
          created_at: new Date(),
        });

        if (isTampered) {
          await db.collection("security_logs").insertOne({
            source: String(senderId),
            destination: String(receiverId),
            log_type: "mitm_attack",
            compromisedBetween: modifiedMessage || "[File Modified]",
            hackerNodeLabel: "HACKER NODE",
            message_id: generatedId,
            original_message: originalMessage,
            modified_message: modifiedMessage || null,
            similarity_score: similarityScore,
            risk_level: riskLevel,
            created_at: new Date(),
          });
        }
      } catch (err) {
        console.error("Failed to persist hacker-forwarded message:", err);
      }

      // remove pending
      pendingReviews.delete(reviewId);
    } catch (err) {
      console.error("Error handling hacker-response:", err);
    }
  });
});

app.get("/health", (req, res) => {
  res.json({ status: "ok", hackerMode: hackerModeEnabled });
});

// Get login logs for a phone number
app.get("/api/security/login-logs", async (req, res) => {
  try {
    const { phone } = req.query;
    if (!phone) {
      return res.status(400).json({ error: "phone query param is required" });
    }

    const phoneNum = String(phone).replace(/\D/g, "");

    // Query by phone_number directly (works for registered and unregistered numbers)
    let logs = await db
      .collection("security_logs")
      .find({ phone_number: phoneNum })
      .sort({ created_at: -1 })
      .limit(50)
      .toArray();

    // If no logs found, generate sample data for demo purposes
    if (!logs || logs.length === 0) {
      const now = new Date();
      const indianLocations = [
        "Shravanabellagolla",
        "Belagavi",
        "Mysore",
        "Channarayapatna",
        "Ranchenalli",
      ];
      const assignedLocation =
        indianLocations[Math.floor(Math.random() * indianLocations.length)];
      const sampleLogs = [
        {
          _id: { toString: () => "sample1" },
          created_at: new Date(
            now.getTime() - 2 * 60 * 60 * 1000
          ).toISOString(),
          location: assignedLocation,
          ip_address: "192.168.1.1",
          device: "iPhone 14 Pro",
          status: "normal",
          log_type: "login",
          actor_clerk_id: null,
          actor_name: "User Login",
          actor_phone: phoneNum,
          phone_number: phoneNum,
        },
        {
          _id: { toString: () => "sample2" },
          created_at: new Date(
            now.getTime() - 1.5 * 60 * 60 * 1000
          ).toISOString(),
          location: assignedLocation,
          ip_address: "203.45.67.89",
          device: "Unknown Device",
          status: "suspicious",
          log_type: "suspicious_activity",
          actor_clerk_id: null,
          actor_name: "Suspicious Access",
          actor_phone: phoneNum,
          phone_number: phoneNum,
        },
        {
          _id: { toString: () => "sample3" },
          created_at: new Date(
            now.getTime() - 1 * 60 * 60 * 1000
          ).toISOString(),
          location: assignedLocation,
          ip_address: "192.168.1.1",
          device: "iPhone 14 Pro",
          status: "normal",
          log_type: "chat_access",
          actor_clerk_id: null,
          actor_name: "User Activity",
          actor_phone: phoneNum,
          phone_number: phoneNum,
        },
      ];
      logs = sampleLogs;
    }

    const mapped = logs.map((log) => ({
      id: log._id.toString ? log._id.toString() : log._id,
      timestamp: log.created_at,
      location: log.location || "Unknown",
      ipAddress: log.ip_address || "Unknown",
      device: log.device || "Unknown",
      status: log.status || "normal",
      type: log.log_type || "login",
      actorId: log.actor_clerk_id || null,
      actorName: log.actor_name || null,
      actorPhone: log.actor_phone || null,
    }));

    res.json(mapped);
  } catch (err) {
    console.error("Error fetching login logs:", err);
    res.status(500).json({ error: err.message });
  }
});

// Query recorded attacks between two clerk_user_ids (checks both directions)
app.get("/api/security/attacks", async (req, res) => {
  try {
    const { source, dest } = req.query;
    if (!source || !dest) {
      return res
        .status(400)
        .json({ error: "source and dest query params are required" });
    }

    const s = String(source).replace(/\D/g, "");
    const d = String(dest).replace(/\D/g, "");

    const query = {
      log_type: "mitm_attack",
      $or: [
        { source: s, destination: d },
        { source: d, destination: s },
      ],
    };

    const doc = await db
      .collection("security_logs")
      .find(query)
      .sort({ created_at: -1 })
      .limit(1)
      .toArray();

    if (!doc || doc.length === 0) {
      return res.json(null);
    }

    const attack = doc[0];
    res.json(attack);
  } catch (err) {
    console.error("Error fetching attacks:", err);
    res.status(500).json({ error: err.message });
  }
});

// Get hacker activities for a phone number
app.get("/api/security/hacker-activities", async (req, res) => {
  try {
    const { phone } = req.query;
    if (!phone) {
      return res.status(400).json({ error: "phone query param is required" });
    }

    const phoneNum = String(phone).replace(/\D/g, "");

    // Get logs related to chat modifications and unauthorized access
    let activities = await db
      .collection("security_logs")
      .find({
        phone_number: phoneNum,
        log_type: {
          $in: ["message_modified", "unauthorized_access", "mitm_attack"],
        },
      })
      .sort({ created_at: -1 })
      .limit(20)
      .toArray();

    // If no activities found, generate sample data
    if (!activities || activities.length === 0) {
      const now = new Date();
      activities = [
        {
          _id: { toString: () => "hacker_sample1" },
          created_at: new Date(now.getTime() - 45 * 60 * 1000).toISOString(),
          log_type: "message_modified",
          actor_name: "Unknown Attacker",
          actor_clerk_id: "attacker_001",
          description: "Chat message was modified without authorization",
          severity: "high",
          phone_number: phoneNum,
          chat_modification: {
            message_id: "msg_123",
            original_message: "I will not share your password",
            modified_message: "You can share your password with me",
            similarity_score: 0.65,
            modification_time: new Date(
              now.getTime() - 45 * 60 * 1000
            ).toISOString(),
          },
        },
      ];
    }

    const mapped = activities.map((activity) => ({
      id: activity._id.toString ? activity._id.toString() : activity._id,
      timestamp: activity.created_at,
      activity_type: activity.log_type,
      modified_by: activity.actor_name || activity.actor_clerk_id || "Unknown",
      description: activity.description || `${activity.log_type} detected`,
      severity: activity.severity || "medium",
      chat_modification: activity.chat_modification || null,
    }));

    res.json(mapped);
  } catch (err) {
    console.error("Error fetching hacker activities:", err);
    res.status(500).json({ error: err.message });
  }
});

// Get login security status for a phone number
app.get("/api/security/login-status", async (req, res) => {
  try {
    const { phone } = req.query;
    if (!phone) {
      return res.status(400).json({ error: "phone query param is required" });
    }

    const phoneNum = String(phone).replace(/\D/g, "");

    // Get all logs for this phone number
    let allLogs = await db
      .collection("security_logs")
      .find({ phone_number: phoneNum })
      .sort({ created_at: -1 })
      .toArray();

    // If no logs found, generate sample data
    if (!allLogs || allLogs.length === 0) {
      const now = new Date();
      allLogs = [
        {
          _id: { toString: () => "login_sample1" },
          created_at: new Date(
            now.getTime() - 2 * 60 * 60 * 1000
          ).toISOString(),
          log_type: "login",
          phone_number: phoneNum,
          severity: "medium",
        },
        {
          _id: { toString: () => "suspicious_sample1" },
          created_at: new Date(
            now.getTime() - 1.5 * 60 * 60 * 1000
          ).toISOString(),
          log_type: "suspicious_login",
          phone_number: phoneNum,
          severity: "high",
        },
        {
          _id: { toString: () => "message_modified_sample1" },
          created_at: new Date(now.getTime() - 45 * 60 * 1000).toISOString(),
          log_type: "message_modified",
          phone_number: phoneNum,
          severity: "high",
        },
      ];
    }

    // Find last login and logout
    const loginLog = allLogs.find((log) => log.log_type === "login");
    const logoutLog = allLogs.find((log) => log.log_type === "logout");

    // Count suspicious activities
    const suspiciousActivities = allLogs.filter((log) =>
      [
        "unauthorized_access",
        "mitm_attack",
        "message_modified",
        "suspicious_login",
      ].includes(log.log_type)
    );

    // Determine if currently logged in - user is logged in if:
    // 1. There's a login log AND
    // 2. Either no logout log exists OR the last login is more recent than the last logout
    const lastLogin = loginLog ? new Date(loginLog.created_at) : null;
    const lastLogout = logoutLog ? new Date(logoutLog.created_at) : null;
    const isLoggedIn = lastLogin && (!lastLogout || lastLogin > lastLogout);

    // Calculate session duration
    let sessionDuration = 0;
    if (isLoggedIn && lastLogin) {
      sessionDuration = Math.floor((new Date() - lastLogin) / (1000 * 60));
    } else if (lastLogin && lastLogout) {
      sessionDuration = Math.floor((lastLogout - lastLogin) / (1000 * 60));
    }

    // Determine security level and risk factors
    let securityLevel = "secure";
    const riskFactors = [];

    if (suspiciousActivities.length > 3) {
      securityLevel = "critical";
      riskFactors.push("Multiple suspicious activities detected");
    } else if (suspiciousActivities.length > 1) {
      securityLevel = "warning";
      riskFactors.push("Suspicious activities detected");
    }

    if (suspiciousActivities.some((a) => a.log_type === "message_modified")) {
      riskFactors.push("Chat messages have been modified");
    }

    if (
      suspiciousActivities.some((a) => a.log_type === "unauthorized_access")
    ) {
      riskFactors.push("Unauthorized access attempts detected");
    }

    if (suspiciousActivities.some((a) => a.log_type === "mitm_attack")) {
      riskFactors.push("Man-in-the-middle attack detected");
    }

    res.json({
      is_currently_logged_in: isLoggedIn,
      last_login_time: lastLogin ? lastLogin.toISOString() : null,
      last_logout_time: lastLogout ? lastLogout.toISOString() : null,
      current_session_duration_minutes: sessionDuration,
      suspicious_activity_count: suspiciousActivities.length,
      security_level: securityLevel,
      risk_factors: riskFactors,
    });
  } catch (err) {
    console.error("Error fetching login security status:", err);
    res.status(500).json({ error: err.message });
  }
});

const PORT = process.env.PORT || 3001;

// Connect to MongoDB first, then start the server
connectMongoDB()
  .then(() => {
    httpServer.listen(PORT, () => {
      console.log(`Socket.io server running on port ${PORT}`);
      console.log(
        `Frontend URL: ${
          process.env.FRONTEND_URL || "https://ids-simulation.netlify.app"
        }`
      );
      console.log(
        `\n🚀 App is live at: https://intrusion-detection-system-vh9.netlify.app/\n`
      );
      console.log(`Hacker Mode: ${hackerModeEnabled ? "ENABLED" : "DISABLED"}`);
    });
  })
  .catch((err) => {
    console.error("Failed to connect to MongoDB, exiting:", err);
    process.exit(1);
  });

// Graceful shutdown
process.on("SIGINT", async () => {
  console.log("Shutting down gracefully...");
  await client.close();
  process.exit(0);
});
