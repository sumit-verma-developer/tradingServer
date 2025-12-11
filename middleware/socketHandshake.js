import jwt from "jsonwebtoken";
import { UnauthenticatedError } from "../errors/index.js";
import User from "../models/user.js";

const authenticateSocketUser = async (socket, next) => {
  try {
    const rawToken =
      socket?.handshake?.auth?.token ||
      socket?.handshake?.headers?.authorization ||
      socket?.handshake?.query?.token;

    if (!rawToken || typeof rawToken !== "string") {
      return next(new UnauthenticatedError("Authentication is required"));
    }

    const token = rawToken.startsWith("Bearer ")
      ? rawToken.split(" ")[1]
      : rawToken;

    if (process.env.DEBUG_SOCKET_AUTH === "true") {
      console.log("[socketHandshake] received token format:",
        rawToken.startsWith("Bearer ") ? "Bearer" : "raw");
    }

    let decoded;
    try {
      decoded = jwt.verify(token, process.env.SOCKET_TOKEN_SECRET);
      if (process.env.DEBUG_SOCKET_AUTH === "true") {
        console.log("[socketHandshake] verified with SOCKET_TOKEN_SECRET");
      }
    } catch (err) {
      const allowAppToken = process.env.ALLOW_APP_TOKEN_FOR_STOCKS === "true";
      if (!allowAppToken) {
        throw err;
      }
      decoded = jwt.verify(token, process.env.JWT_SECRET);
      if (process.env.DEBUG_SOCKET_AUTH === "true") {
        console.log("[socketHandshake] verified with JWT_SECRET (fallback)");
      }
    }

    const userId = decoded.id || decoded.userId;
    const user = await User.findById(userId);
    if (!user) {
      return next(new UnauthenticatedError("User not found"));
    }

    socket.user = user;
    next();
  } catch (err) {
    console.log("Socket authentication error:", err);
    next(new UnauthenticatedError("Authentication is invalid"));
  }
};

export default authenticateSocketUser;
