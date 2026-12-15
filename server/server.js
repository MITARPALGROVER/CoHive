import http from "http";
import express from "express";
import "dotenv/config";
import cors from "cors";
import connectDB from "./config/db.js";
import authRoute from "./routes/auth.js";
import channelRoute from "./routes/channels.js";
import messageRoute from "./routes/messageRoutes.js";
import postRoute from "./routes/posts.js";
import pollRoute from "./routes/polls.js";
import adminRoute from "./routes/admin.js";
import dmRoute from "./routes/dms.js";
import { initSocket } from "./socket/index.js";
import { errorHandler, notFound } from "./middleware/errorHandler.js";

const app = express();
app.use(express.json());

const allowedOrigins = (process.env.CLIENT_URL || "https://co-hive-xi.vercel.app/")
  // .split(",")
  // .map((origin) => origin.trim())
  // .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      // Non-browser tools (curl, Postman) may omit Origin.
      if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
      return callback(new Error("Origin is not allowed by CORS."));
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

const server = http.createServer(app);
const io = initSocket(server, allowedOrigins);
app.set("io", io);

app.use("/api/auth", authRoute);
app.use("/api/students", authRoute);
app.use("/api/channels", channelRoute);
app.use("/api/messages", messageRoute);
app.use("/api/posts", postRoute);
app.use("/api/polls", pollRoute);
app.use("/api/admin", adminRoute);
app.use("/api/dms", dmRoute);

app.get("/api/health", (_, res) => {
  res.status(200).json({ status: "ok", time: new Date() });
});

app.use(notFound);
app.use(errorHandler);

const PORT = Number(process.env.PORT) || 5000;

connectDB()
  .then(() => {
    server.listen(PORT, () => {
      console.log(`Server Running at http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error("Failed to connect to MongoDB:", err);
    process.exit(1);
  });
