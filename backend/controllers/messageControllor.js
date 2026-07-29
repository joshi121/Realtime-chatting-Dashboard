import Message from "../models/messagemodel.js"
import bcrpyt from "bcryptjs"
import mongoose from "mongoose";
import { io , userSocketMap } from "../socket.js";
import User  from "../models/usermodel.js";

export const sendmessagecontrollor = async (req , res)=>{
    try {
        const message = req.body.message;
        const senderId = req.user.id;
        const receiverId = req.params.id;

        if (!message) {
            return res.status(400).json({ message: "Message content cannot be empty" });
        }
        const newMessage = await Message.create({ senderId, receiverId, message });

        const populatedMessage = await Message.findById(newMessage._id)
            .populate("senderId", "name email")
            .populate("receiverId", "name email");

        const receiverSocketId = userSocketMap[req.params.id]; 
        if (receiverSocketId) {
            io.to(receiverSocketId).emit("newMessage", populatedMessage);
        }
        return res.status(201).json({ newMessage: populatedMessage });
    } catch (error) {
        console.error("Send message error:", error);
        return res.status(400).json({ message: "Internal server error" });
    }
};

export const getmessagecontrollor = async (req , res)=>{
    try {
        const senderId = req.user.id;
        const receiverId = req.params.id;

        const conversation = await Message.find({
            $or: [
                { senderId: senderId, receiverId: receiverId },
                { senderId: receiverId, receiverId: senderId }
            ]
        }).sort({ createdAt: 1 }); 

        return res.status(200).json({ conversation });
    } catch (error) {
        console.error(error);
        return res.status(500).json({ message: "Internal server error" });
    }
};

// Global Chat Feed Timeline
export const getGlobalTimelineController = async (req, res) => {
    try {
        const hostId = req.user.id;

        const globalFeed = await Message.find({
            $or: [
                { senderId: hostId },
                { receiverId: hostId }
            ]
        })
        .populate("senderId", "name email")
        .populate("receiverId", "name email")
        .sort({ createdAt: 1 });

        return res.status(200).json(globalFeed);
    } catch (error) {
        console.error("Global timeline fetch error:", error);
        return res.status(500).json({ message: "Internal server error" });
    }
};

export const getRegisteredUsersController = async (req, res) => {
    try {
        const hostId = String(req.user?.id || '');
        console.log("[REGISTERED USERS CONTROLLER] Logged in hostId:", hostId);

        let query = {};
        if (hostId) {
            query = { _id: { $ne: hostId } };
        }

        const allUsers = await User.find(query).select("-password");
        console.log(`[REGISTERED USERS CONTROLLER] Found ${allUsers.length} other registered users in DB.`);

        return res.status(200).json(allUsers);
    } catch (error) {
        console.error("Users fetch error:", error);
        return res.status(500).json({ message: "Internal server error" });
    }
};

// Backend Controller: Get Only Today's Messages for Host User
export const getTodaysMessagesController = async (req, res) => {
    try {
        const hostId = req.user.id;

        const startOfToday = new Date();
        startOfToday.setHours(0, 0, 0, 0);

        const endOfToday = new Date();
        endOfToday.setHours(23, 59, 59, 999);

        const messages = await Message.find({
            $or: [ { senderId: hostId }, { receiverId: hostId } ],
            createdAt: { $gte: startOfToday, $lte: endOfToday }
        })
        .populate("senderId", "name email")
        .populate("receiverId", "name email")
        .sort({ createdAt: 1 });

        return res.status(200).json(messages);
    } catch (error) {
        console.error("Today's messages fetch error:", error);
        return res.status(500).json({ message: "Error fetching today's messages" });
    }
};

// Toggle Bookmark Status for a message
export const toggleBookmarkController = async (req, res) => {
    try {
        const userId = req.user.id;
        const { messageId } = req.params;

        const user = await User.findById(userId);
        if (!user) return res.status(404).json({ message: "User not found" });

        const isBookmarked = user.bookmarkedMessages.includes(messageId);
        if (isBookmarked) {
            user.bookmarkedMessages = user.bookmarkedMessages.filter(id => id.toString() !== messageId);
        } else {
            user.bookmarkedMessages.push(messageId);
        }

        await user.save();
        return res.status(200).json({
            message: isBookmarked ? "Bookmark removed" : "Message bookmarked",
            bookmarkedMessages: user.bookmarkedMessages
        });
    } catch (error) {
        console.error("Bookmark toggle error:", error);
        return res.status(500).json({ message: "Internal server error" });
    }
};

// Fetch all populated Bookmarked Messages for user
export const getBookmarksController = async (req, res) => {
    try {
        const userId = req.user.id;
        const user = await User.findById(userId).populate({
            path: "bookmarkedMessages",
            populate: [
                { path: "senderId", select: "name" },
                { path: "receiverId", select: "name" }
            ]
        });

        if (!user) return res.status(404).json({ message: "User not found" });
        return res.status(200).json(user.bookmarkedMessages || []);
    } catch (error) {
        console.error("Get bookmarks error:", error);
        return res.status(500).json({ message: "Internal server error" });
    }
};

// Delete a specific Bookmark from user's bookmark section
export const deleteBookmarkController = async (req, res) => {
    try {
        const userId = req.user.id;
        const { messageId } = req.params;

        const user = await User.findById(userId);
        if (!user) return res.status(404).json({ message: "User not found" });

        user.bookmarkedMessages = user.bookmarkedMessages.filter(id => id.toString() !== messageId);
        await user.save();

        return res.status(200).json({
            message: "Bookmark deleted from list",
            bookmarkedMessages: user.bookmarkedMessages
        });
    } catch (error) {
        console.error("Delete bookmark error:", error);
        return res.status(500).json({ message: "Internal server error" });
    }
};

// Toggle Highlight Status for a message
export const toggleHighlightController = async (req, res) => {
    try {
        const userId = req.user.id;
        const { messageId } = req.params;

        const user = await User.findById(userId);
        if (!user) return res.status(404).json({ message: "User not found" });

        const isHighlighted = user.highlightedMessages.includes(messageId);
        if (isHighlighted) {
            user.highlightedMessages = user.highlightedMessages.filter(id => id.toString() !== messageId);
        } else {
            user.highlightedMessages.push(messageId);
        }

        await user.save();
        return res.status(200).json({
            message: isHighlighted ? "Highlight removed" : "Message highlighted",
            highlightedMessages: user.highlightedMessages
        });
    } catch (error) {
        console.error("Highlight toggle error:", error);
        return res.status(500).json({ message: "Internal server error" });
    }
};

// Fetch all populated Highlighted Messages for user
export const getHighlightsController = async (req, res) => {
    try {
        const userId = req.user.id;
        const user = await User.findById(userId).populate({
            path: "highlightedMessages",
            populate: [
                { path: "senderId", select: "name" },
                { path: "receiverId", select: "name" }
            ]
        });

        if (!user) return res.status(404).json({ message: "User not found" });
        return res.status(200).json(user.highlightedMessages || []);
    } catch (error) {
        console.error("Get highlights error:", error);
        return res.status(500).json({ message: "Internal server error" });
    }
};