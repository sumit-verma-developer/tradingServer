import mongoose from "mongoose";

function maskMongoUri(uri) {
  if (!uri) return "<empty URI>";
  try {
    const u = new URL(uri);
    if (u.username) u.username = "***";
    if (u.password) u.password = "***";
    return u.toString();
  } catch (e) {
    return uri.replace(/(mongodb(\+srv)?:\/\/)([^:]+):([^@]+)@/i, "$1***:***@");
  }
}

function normalizeUri(raw) {
  if (!raw) return raw;
  // Trim whitespace and strip any surrounding quotes accidentally included in .env
  let uri = String(raw).trim().replace(/^['"]|['"]$/g, "");
  // Remove internal whitespace/newlines that may corrupt the URI
  uri = uri.replace(/\s+/g, "");
  return uri;
}

const connectDB = async (url) => {
  const chosen = url ? "MongoDB_URI/MONGO_URI" : "<none>";
  url = normalizeUri(url);
  const options = {
    serverSelectionTimeoutMS: 10000,
  };
  try {
    console.log(`Using connection env: ${chosen}`);
    console.log("Connecting to MongoDB:", maskMongoUri(url));
    const conn = await mongoose.connect(url, options);
    console.log("MongoDB connected:", conn.connection.host);
    return conn;
  } catch (err) {
    console.error("MongoDB connection error:", err.message);
    throw err;
  }
};

export default connectDB;
