import Message from "../models/messagemodel.js"
import bcrpyt from "bcryptjs"
import mongoose from "mongoose";
import { io , userSocketMap } from "../socket.js";
import User  from "../models/usermodel.js";

export const sendmessagecontrollor = async (req , res)=>{
    try{const message  = req.body.message;
    const senderId = new mongoose.Types.ObjectId(req.user.id);
    const receiverId = new mongoose.Types.ObjectId(req.params.id);
    if (!message) {
            return res.status(400).json({ message: "Message content cannot be empty" });
    }
    const newMessage = await Message.create({senderId , receiverId , message});
    const receiverSocketId = userSocketMap[req.params.id]; 
    if (receiverSocketId) {
        io.to(receiverSocketId).emit("newMessage", newMessage);
    }
    return res.status(201).json({
            newMessage
        });
    }catch(error){
        return res.status(400).json({
            message:"internal server error"
        })
    }
}

export const getmessagecontrollor =async(req , res)=>{
    try {
        const senderId = new mongoose.Types.ObjectId(req.user.id);
        const receiverId = new mongoose.Types.ObjectId(req.params.id);

        
        const conversation = await Message.find({
            $or: [
                { senderId: senderId, receiverId: receiverId },
                { senderId: receiverId, receiverId: senderId }
            ]
        }).sort({ createdAt: 1 }); 

        return res.status(200).json({
            
            conversation
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({ message: "Internal server error" });
    }
}

//(Global Chat Feed Timeline)
export const getGlobalTimelineController = async (req, res) => {
    try {
        const hostId = new mongoose.Types.ObjectId(req.user.id); // host ID

        //  every message where host is either the sender OR the receiver
        const globalFeed = await Message.find({
            $or: [
                { senderId: hostId },
                { receiverId: hostId }
            ]
        })
        .populate("senderId", "name")   // Sender collection se name nikalega
        .populate("receiverId", "name") // Receiver collection se name nikalega
        .sort({ createdAt: 1 });        // 1 = Oldest at top, Latest at the bottom (Scroll format)

        return res.status(200).json(globalFeed);
    } catch (error) {
        console.error("Global timeline fetch error:", error);
        return res.status(500).json({ message: "Internal server error" });
    }
};

export const getRegisteredUsersController = async (req, res) => {
    try {
        const rawId = req.user?.id
        console.log("LOGGED IN USER RAW ID FROM TOKEN:", rawId);

        if (!rawId) {
            return res.status(401).json({ message: "Auth token filter failed: No user ID context found" });
        }
        const loggedInHostId = new mongoose.Types.ObjectId(rawId); // hosts's id 
        console.log("LOGGED IN USER ID FROM TOKEN:", loggedInHostId);
        // Database se saare users uthao, lekin Swayam (host) ko chhodkar
        // Aur safety ke liye unka password mat nikalna (-password)
        const allUsers = await User.find({ _id: { $ne: loggedInHostId } }).select("-password");
        console.log("DATABASE SE AAYE USERS COUNT:", allUsers.length);

        return res.status(200).json(allUsers);
    } catch (error) {
        console.error("Users fetch error:", error);
        return res.status(500).json({ message: "Internal server error" });
    }
};

// Backend Controller: Get Only Today's Messages for Host User
export const getTodaysMessagesController = async (req, res) => {
    try {
        const hostId = new mongoose.Types.ObjectId(req.user.id); // Token se host ki ID nikal li

        // date range set karna (Subah 12:00 AM se Raat ke 11:59 PM tak)
        const startOfToday = new Date();
        startOfToday.setHours(0, 0, 0, 0);

        const endOfToday = new Date();
        endOfToday.setHours(23, 59, 59, 999);

        // Query: Jahan Host sender ya receiver ho AND Time sirf aaj ka ho
        const messages = await Message.find({
            $or: [ { senderId: hostId }, { receiverId: hostId } ],
            createdAt: { $gte: startOfToday, $lte: endOfToday }
        })
        .populate("senderId", "name")   // From name tags nikalne ke liye
        .populate("receiverId", "name") // To name tags nikalne ke liye
        .sort({ createdAt: 1 });        // Line se render karne ke liye

        return res.status(200).json(messages);
    } catch (error) {
        console.error("Today's messages fetch error:", error);
        return res.status(500).json({ message: "Error fetching today's messages" });
    }
};