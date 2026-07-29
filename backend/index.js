import express from "express";
import dotenv from "dotenv";
dotenv.config();

import cookieParser from "cookie-parser";
import { connectToDb } from "./config/database.js";
import Router from "./routes/userRoutes.js";
import logger from "./utils/logger.js";
import msgRouter from "./routes/MessageRoutes.js";
import { app, server } from "./socket.js";
import cors from "cors";

import newsRoutes from "./routes/newsRoutes.js";
import stockRoutes from "./routes/stockRoutes.js";
import { fetchAndStoreNews } from "./controllers/newsControllor.js";
import { startNewsSyncScheduler } from "./services/syncScheduler.js";

const allowedOrigins = [
    "http://localhost:5173",
    "http://localhost:5174",
    "http://localhost:5175",
    process.env.FRONTEND_URL
].filter(Boolean);

app.use(cors({
    origin: function (origin, callback) {
        if (!origin || allowedOrigins.includes(origin)) {
            callback(null, true);
        } else {
            callback(new Error('Not allowed by CORS'));
        }
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE"],
}));

app.use(express.json());
app.use(cookieParser());
app.use("/api/chatapp/user", Router);
app.use("/api/messages", msgRouter);
app.use("/api/news", newsRoutes);
app.use("/api/stock", stockRoutes);

const PORT = process.env.PORT || 3000;

const startServer = async () => {
    // 1. Await MongoDB Connection FIRST
    const isConnected = await connectToDb();

    // 2. Start HTTP & Socket Server
    server.listen(PORT, async () => {
        console.log(` Server running on port ${PORT}`);

        if (isConnected) {
            console.log(" [NEWS INGESTION]: Initializing past 24-hour news feed...");
            try {
                await fetchAndStoreNews();
            } catch (e) {
                console.error("Initial news ingestion warning:", e.message);
            }

            startNewsSyncScheduler(isConnected);
        } else {
            console.warn("⚠️ [SERVER WARNING]: Started server without active MongoDB connection. Start MongoDB to resume news feed.");
        }
    });
};

startServer();