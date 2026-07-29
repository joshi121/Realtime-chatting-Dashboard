import express from "express"
import { 
    sendmessagecontrollor, 
    getmessagecontrollor, 
    getGlobalTimelineController, 
    getRegisteredUsersController, 
    getTodaysMessagesController,
    toggleBookmarkController,
    getBookmarksController,
    deleteBookmarkController,
    toggleHighlightController,
    getHighlightsController
} from "../controllers/messageControllor.js";
import {isAuthenticated} from "../middleware/authmiddleware.js"

const router = express.Router();
router.route("/sendmessage/:id").post(isAuthenticated , sendmessagecontrollor);
router.route("/receivemessage/:id").get(isAuthenticated , getmessagecontrollor);
router.route("/allmessages").get(isAuthenticated , getGlobalTimelineController);
router.route("/allloggedin").get(isAuthenticated , getRegisteredUsersController);
router.route("/today").get(isAuthenticated, getTodaysMessagesController);

// Bookmark Routes
router.route("/bookmarks").get(isAuthenticated, getBookmarksController);
router.route("/bookmark/:messageId").post(isAuthenticated, toggleBookmarkController).delete(isAuthenticated, deleteBookmarkController);

// Highlight Routes
router.route("/highlights").get(isAuthenticated, getHighlightsController);
router.route("/highlight/:messageId").post(isAuthenticated, toggleHighlightController);

export default router;

