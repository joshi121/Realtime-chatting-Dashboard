import mongoose  from "mongoose"
import logger from "../utils/logger.js"
export const connectToDb = async()=>{
    try{
        await mongoose.connect(process.env.MONGO_URI);
        console.log("Database connected successfully");
    }
    catch(error){
        logger.error("Critical database connection error occurred", { 
            details: error.message 
        });
        process.exit(1);
    }
}