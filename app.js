import express from "express";
import dotenv from "dotenv";
import http from "http";
import swaggerUi from "swagger-ui-express";
import yaml from "yamljs";
import cors from "cors";
import connectDB from "./config/connect.js";
import authrouter from "./routes/auth.js";
import path, { dirname, join } from "path";
import { fileURLToPath } from "url";
import errorHandlerMiddleware from "./middleware/error-handler.js";
import notFoundMiddleware from "./middleware/not-Found.js";
import stockrouter from "./routes/stocks.js";
import authenticateSocketUser from "./middleware/socketAuth.js";
import {
  scheduleDayReset,
update10minCandles,
  generateRandomDataEvery5Second,
} from "./services/cronJob.js";
import { Server } from "socket.io";
import socketHandshake from "./middleware/socketHandshake.js";
import Stock from "./models/stocks.js";

const _filename = fileURLToPath(import.meta.url);
const _dirname = dirname(_filename);

dotenv.config();

scheduleDayReset();
generateRandomDataEvery5Second();
update10minCandles();

const holidays = ["2025-11-24", "2025-12-01"];

const isTradingHour = () => {
  const now = new Date();
  const dayOfWeek = now.getDay(); //-0- (Sunday) • to 6• (Saturday)
  const isweekday = dayOfWeek > 0 && dayOfWeek < 6; // Monday to Friday
  const isTradingTime =
    (now.getHours() === 9 && now.getMinutes() >= 30) ||
    (now.getHours() > 9 && now.getHours() < 15) ||
    (now.getHours() === 15 && now.getMinutes() <= 30);
  //-9:30 AM to 3:30 - PM
  const today = new Date().toISOString().slice(0, 10);
  const isTradingHour = isweekday && isTradingTime && !holidays.includes(today);
  // return isTradingHour;
  return true;
};

const app = express();
app.use(express.json());

const httpServer = http.createServer();
const io = new Server(httpServer, {
  cors: {
    origin: process.env.WEBSERVER_URL || "http://localhost:3001",
    methods: ["GET", "POST"],
    allowedHeaders: ["access-token"],
    credentials: true,
  },
});
io.use(socketHandshake);
io.on("connection", (socket) => {
  console.log("user connected", socket.id);
  // Keep track of all intervals created for this socket so we can clear them on disconnect
  if (!socket.data) socket.data = {};
  if (!socket.data.intervals) socket.data.intervals = new Set();

  socket.on("subscribeToStocks", async (stockSymbol) => {
    console.log(`Client ${socket.id} subscribed to stock: ${stockSymbol}`);

    const sendUpdates = async () => {
      try {
        const stock = await Stock.findOne({ symbol: stockSymbol });

        if (!stock) {
          console.error(`Stock with symbol ${stockSymbol} not found.`);
          return;
        } else {
          socket.emit(`stockUpdate:${stockSymbol}`, stock);
        }
      } catch (error) {
        console.error("Error sending stock update:", error);
      }
    };

    sendUpdates();
    const intervalId = setInterval(sendUpdates, 5000); // Update every 5 seconds
    socket.data.intervals.add(intervalId);
    if (!isTradingHour()) {
      clearInterval(intervalId);
      socket.data.intervals.delete(intervalId);
    }
  });
  socket.on("subscribeToMultipleStocks", async (stockSymbols) => {
    console.log(
      `Client ${socket.id} subscribed to stocks: ${stockSymbols.join(", ")}`
    );
    const sendUpdates = async () => {
      try {
        for (const symbol of stockSymbols) {
          const stocks = await Stock.findOne({ symbol: symbol });
          if (!stocks) {
            console.error(
              `No stocks found with symbols: ${stockSymbols.join(", ")}`
            );
            continue;
          } else {
            socket.emit(`stockUpdate:${symbol}`, stocks);
          }
        }
      } catch (error) {
        console.error("Error sending stock update:", error);
      }
    };
    sendUpdates();
    const intervalId = setInterval(sendUpdates, 5000); // Update every 5 seconds
    socket.data.intervals.add(intervalId);
    if (!isTradingHour()) {
      clearInterval(intervalId);
      socket.data.intervals.delete(intervalId);
    }
  });
  socket.on("disconnect", () => {
    console.log(`Client ${socket.id} disconnected`);
    if (socket.data && socket.data.intervals) {
      for (const id of socket.data.intervals) {
        clearInterval(id);
      }
      socket.data.intervals.clear();
    }
  });
});

// Log webserver socket server status
httpServer.listen(process.env.WEBSOCKET_PORT || 4000, () => {
  const address = httpServer.address();
  const port = typeof address === "string" ? address : address.port;
  console.log(`Websocket server is running on port ${port}`);
});

app.get("/", (req, res) => {
  res.send('<h1>Trading API </h1> <a href="/api-docs">API Docs</a>');
});

const swaggerDocument = yaml.load(
  join(path.resolve(_dirname, "./docs/swagger.yaml"))
);
app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerDocument));

// Routes
app.use("/auth", authrouter);
app.use("/stocks", authenticateSocketUser, stockrouter);

// middleware
app.use(cors());
app.use(notFoundMiddleware);
app.use(errorHandlerMiddleware);

//Start Server

const start = async () => {
  try {
    await connectDB(process.env.MongoDB_URI || process.env.MONGO_URI);
    const PORT = process.env.PORT || 3000;
    app.listen(PORT, () => {
      console.log(`Server is running on port http://localhost:${PORT}`);
    });
  } catch (error) {
    console.log(error);
  }
};

start();

//All Library
//yarn add yamljs bcryptjs buffer-from dotenv
// express express-async-errors google-auth-library
// http-status-codes inline-css jsonwebtoken
// jwks-rsa mongoose node-cron node-rsa nodemailer
// otp-generator socket.io swagger-ui-express
