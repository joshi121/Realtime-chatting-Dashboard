import { Server } from "socket.io";
import http from "http";
import express from "express";

const app = express();
const server = http.createServer(app);

const isAllowedOrigin = (origin) => {
    if (!origin) return true;
    const cleanOrigin = origin.replace(/\/$/, "");

    if (/^http:\/\/localhost:(5173|5174|5175|3000)$/.test(cleanOrigin)) return true;
    if (/\.vercel\.app$/.test(cleanOrigin)) return true;

    if (process.env.FRONTEND_URL) {
        const envOrigin = process.env.FRONTEND_URL.replace(/\/$/, "");
        if (cleanOrigin === envOrigin) return true;
    }

    return false;
};

const io = new Server(server, {
    cors: {
        origin: function (origin, callback) {
            if (isAllowedOrigin(origin)) {
                callback(null, true);
            } else {
                callback(null, false);
            }
        },
        credentials: true,
        methods: ["GET", "POST"]
    }
});

const userSocketMap = {}; 

io.on("connection", (socket) => {
    console.log(" [BACKEND SUCCESS]: Ek naya user connect hua hai! Socket ID:", socket.id);
    const userId = socket.handshake.query.userId;
    console.log(" [BACKEND ID CHECK]: Query parameters me mili User ID:", userId);
    if (userId) userSocketMap[userId] = socket.id;

    // Send online users list to everyone
    io.emit("getOnlineUsers", Object.keys(userSocketMap));

    socket.on("disconnect", () => {
        console.log(" [BACKEND NOTICE]: User disconnect ho gaya, socket ID:", socket.id);
        delete userSocketMap[userId];
        io.emit("getOnlineUsers", Object.keys(userSocketMap));
    });
});

export { app, io, server, userSocketMap };