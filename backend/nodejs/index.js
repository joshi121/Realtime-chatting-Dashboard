import express from "express"
import dotenv from "dotenv"
import cookieParser from "cookie-parser" 
import {connectToDb} from "./config/database.js"
import Router from "./routes/userRoutes.js"
import logger from "./utils/logger.js";
import msgRouter from"./routes/MessageRoutes.js";
import { app, server } from "./socket.js";
import cors from "cors";

dotenv.config();

app.use(cors({
    origin: "http://localhost:5173", 
    credentials: true,               // Cookies allowed
    methods: ["GET", "POST"], // methods used
}));

app.use(express.json());
app.use(cookieParser());
app.use( "/api/chatapp/user", Router);
app.use("/api/messages" , msgRouter)

connectToDb();

const PORT = 3000;
server.listen(PORT, () => {
    console.log(` Server running on port ${PORT}`);
});