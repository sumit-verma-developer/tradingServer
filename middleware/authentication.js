import jwt from "jsonwebtoken";
import { UnauthenticatedError } from "../errors/index.js";

const authenticatedUser = (req, res, next) => {
  const authHeader = req.header("Authorization");

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    throw new UnauthenticatedError("Authentication is required");
  }

  const token = authHeader.split(" ")[1];
  
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.user = { userId: payload.id || payload.userId, name: payload.name };
    next();
  } catch (err) {
    throw new UnauthenticatedError("Authentication is invalid");
  }
};

export default authenticatedUser;
