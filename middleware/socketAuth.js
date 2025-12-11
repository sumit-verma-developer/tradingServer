import jwt from "jsonwebtoken";
import { UnauthenticatedError } from "../errors/index.js";

const authenticateSocketUser = (req, res, next) => {
  const authHeader = req.header("Authorization");

  console.log("authHeader", authHeader);

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    throw new UnauthenticatedError("Authentication is required");
  }

  const token = authHeader.split(" ")[1];


  console.log("socket_token", token);

  try {
    const payload = jwt.verify(token, process.env.SOCKET_TOKEN_SECRET);
    req.user = { userId: payload.id || payload.userId, name: payload.name };
    next();
  } catch (err) {
    throw new UnauthenticatedError("Authentication is invalid");
  }
};

export default authenticateSocketUser;
